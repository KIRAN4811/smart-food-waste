"""Model loading, caching, uncertainty estimation, and inference service for SmartFood AI."""

from __future__ import annotations

import json
import math
from datetime import date as DateType
from pathlib import Path
from typing import Any

import joblib
import pandas as pd

from app.datasets.dataset_loader import SECTOR_DATASET_SPECS, normalize_sector

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
REGISTRY_PATH = ARTIFACTS_DIR / "training_registry.json"

INSUFFICIENT_BUFFER_MSG = "Insufficient historical data to calculate a reliable AI buffer."

_CACHE: dict[str, dict[str, Any]] = {}


def load_model_bundle(sector: str) -> dict[str, Any]:
    key = normalize_sector(sector)
    if key in _CACHE:
        return _CACHE[key]
    spec = SECTOR_DATASET_SPECS[key]
    path = ARTIFACTS_DIR / spec["model_file"]
    if not path.exists():
        raise FileNotFoundError(
            f"Trained model artifact missing for '{key}': {path}. Run POST /api/models/train first."
        )
    bundle = joblib.load(path)
    _CACHE[key] = bundle
    return bundle


def clear_model_cache() -> None:
    _CACHE.clear()


def get_training_registry() -> list[dict[str, Any]]:
    if not REGISTRY_PATH.exists():
        return []
    return json.loads(REGISTRY_PATH.read_text(encoding="utf-8"))


def _month_to_season(month: int) -> str:
    if month in (3, 4, 5, 6):
        return "summer"
    if month in (7, 8, 9):
        return "monsoon"
    return "winter"


def _resolve_ai_buffer(
    bundle: dict[str, Any],
    sector: str,
    canonical_name: str,
    meal_type: str | None,
    is_weekend: int,
    month: int,
) -> tuple[dict[str, Any] | None, str | None]:
    """Look up the most specific empirically validated holdout residual quantile (p80).

    Includes seasonal, weekday/weekend, and meal-type residual segmentation.
    Never silently falls back to a fixed percentage if no bucket has sufficient validation data.
    """
    stats = bundle.get("uncertainty_stats") or {}
    item_l = canonical_name.strip().lower()
    day_kind = "weekend" if is_weekend == 1 else "weekday"
    meal_l = (meal_type or "").strip().lower()
    season = _month_to_season(month)

    by_season = stats.get("by_item_season") or {}
    by_seg = stats.get("by_item_segment") or {}
    by_meal = stats.get("by_item_meal") or {}
    by_item = stats.get("by_item") or {}

    if sector == "retailer":
        sn_key = f"{item_l}|_|{day_kind}|{season}"
        if sn_key in by_season:
            return by_season[sn_key], f"item+{day_kind}+{season} (n={by_season[sn_key]['sample_count']})"
        seg_key = f"{item_l}|_|{day_kind}"
        if seg_key in by_seg:
            return by_seg[seg_key], f"item+{day_kind} (n={by_seg[seg_key]['sample_count']})"
    else:
        sn_key = f"{item_l}|{meal_l}|{day_kind}|{season}"
        if meal_l and sn_key in by_season:
            return by_season[sn_key], f"item+{meal_type}+{day_kind}+{season} (n={by_season[sn_key]['sample_count']})"
        seg_key = f"{item_l}|{meal_l}|{day_kind}"
        if meal_l and seg_key in by_seg:
            return by_seg[seg_key], f"item+{meal_type}+{day_kind} (n={by_seg[seg_key]['sample_count']})"
        meal_key = f"{item_l}|{meal_l}"
        if meal_l and meal_key in by_meal:
            return by_meal[meal_key], f"item+{meal_type} (n={by_meal[meal_key]['sample_count']})"

    if canonical_name in by_item:
        return by_item[canonical_name], f"item holdout (n={by_item[canonical_name]['sample_count']})"

    return None, None


def predict_demand_for_item(
    sector: str,
    item_name: str,
    prediction_date: DateType,
    expected_people: int | None = None,
    meal_type: str | None = None,
    business_id: str | None = None,
    promotion: str = "No",
    festival_or_holiday: str = "No",
) -> dict[str, Any]:
    """Generate a real ML demand prediction plus empirically derived AI Buffer (%)."""
    key = normalize_sector(sector)
    bundle = load_model_bundle(key)
    item_col = bundle["item_col"]
    defaults_map: dict[str, dict[str, Any]] = bundle["item_defaults"]

    canonical_name = None
    for k in defaults_map:
        if k.strip().lower() == item_name.strip().lower():
            canonical_name = k
            break

    if canonical_name is None:
        return {
            "item_name": item_name,
            "sector": key,
            "predicted_demand": None,
            "ai_buffer_percentage": None,
            "buffer_quantity": None,
            "recommended_preparation_quantity": None,
            "buffer_method": None,
            "buffer_basis": None,
            "uncertainty_sample_count": 0,
            "item_mae": None,
            "model_name": bundle["model_name"],
            "model_version": bundle["model_version"],
            "algorithm": bundle["algorithm"],
            "meal_type": meal_type,
            "unit": "units" if key == "retailer" else "plates",
            "insufficient_data": True,
            "status": "Insufficient Data",
            "message": INSUFFICIENT_BUFFER_MSG,
        }

    row = dict(defaults_map[canonical_name])
    row[item_col] = canonical_name
    dow = prediction_date.weekday()
    is_weekend = 1 if dow >= 5 else 0
    row["day_of_week"] = dow
    row["month"] = prediction_date.month
    row["is_weekend"] = is_weekend

    if key in ("canteen", "restaurant"):
        if business_id:
            row["Business_ID"] = business_id
        if meal_type:
            row["Meal_Type"] = meal_type
        if expected_people is not None and expected_people > 0:
            row["Number_of_People"] = expected_people
    elif key == "hostel":
        if business_id:
            row["Business_ID"] = business_id
        if meal_type:
            row["Meal_Type"] = meal_type
        if expected_people is not None and expected_people > 0:
            row["Expected_Meal_Participants"] = expected_people
    elif key == "retailer":
        if business_id:
            row["Store_ID"] = business_id
        if expected_people is not None and expected_people > 0:
            row["Number_of_Customers"] = expected_people
        row["Promotion"] = promotion
        row["Festival_or_Holiday"] = festival_or_holiday

    X = pd.DataFrame([row], columns=bundle["feature_cols"])
    raw_pred = float(bundle["pipeline"].predict(X)[0])
    if bundle.get("mode") == "rate_per_person":
        people_val = (
            expected_people
            if (expected_people is not None and expected_people > 0)
            else 100
        )
        predicted = max(0, int(round(max(0.0, raw_pred) * people_val)))
    else:
        predicted = max(0, int(round(raw_pred)))

    effective_meal = row.get("Meal_Type")
    buf_info, buf_basis = _resolve_ai_buffer(
        bundle, key, canonical_name, effective_meal, is_weekend, prediction_date.month
    )
    if buf_info is None:
        return {
            "item_name": canonical_name,
            "sector": key,
            "predicted_demand": predicted,
            "ai_buffer_percentage": None,
            "buffer_quantity": None,
            "recommended_preparation_quantity": None,
            "buffer_method": None,
            "buffer_basis": None,
            "uncertainty_sample_count": 0,
            "item_mae": None,
            "model_name": bundle["model_name"],
            "model_version": bundle["model_version"],
            "algorithm": bundle["algorithm"],
            "meal_type": effective_meal,
            "unit": row.get("Unit", "plates"),
            "insufficient_data": True,
            "status": "Insufficient Data",
            "message": INSUFFICIENT_BUFFER_MSG,
        }

    ai_buffer_pct = float(buf_info["ai_buffer_percentage"])
    raw_buffer = predicted * (ai_buffer_pct / 100.0)
    buffer_qty = round(raw_buffer, 2)
    recommended_prep = max(0, int(math.ceil(round(predicted + raw_buffer, 6))))

    return {
        "item_name": canonical_name,
        "sector": key,
        "predicted_demand": predicted,
        "ai_buffer_percentage": ai_buffer_pct,
        "buffer_quantity": buffer_qty,
        "recommended_preparation_quantity": recommended_prep,
        "buffer_method": (bundle.get("uncertainty_stats") or {}).get("method"),
        "buffer_basis": buf_basis,
        "uncertainty_sample_count": int(buf_info.get("sample_count", 0)),
        "item_mae": buf_info.get("item_mae"),
        "model_name": bundle["model_name"],
        "model_version": bundle["model_version"],
        "algorithm": bundle["algorithm"],
        "meal_type": effective_meal,
        "unit": row.get("Unit", "plates"),
        "insufficient_data": False,
        "status": "Ready",
        "message": None,
    }
