"""Chronological training script for all four SmartFood AI demand models.

Trains:
  - canteen_model.joblib      (college_canteen.csv — 94,208 rows, RandomForestRegressor)
  - restaurant_model.joblib   (restaurant.csv      — 183,952 rows, RandomForestRegressor)
  - hotel_model.joblib        (hotel.csv           — 200,750 rows, RandomForestRegressor)
  - retailer_model.joblib     (grocery.csv         — 326,310 rows, HistGradientBoostingRegressor log1p)

STRICTLY:
  - Chronological split: train < 2026-07-01, test >= 2026-07-01 (NO random shuffle!)
  - Compares Baseline (group historical mean) vs ML model
  - Zero leakage columns used as inputs
  - Computes real One-Sided Split-Conformal Residual Quantile (p80) AI Buffer (%)
    per item / meal_type / weekday-or-weekend strictly from unseen holdout residuals.
"""

from __future__ import annotations

import json
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import joblib
import numpy as np
import pandas as pd
from sklearn.compose import ColumnTransformer, TransformedTargetRegressor
from sklearn.ensemble import HistGradientBoostingRegressor, RandomForestRegressor
from sklearn.metrics import mean_absolute_error, root_mean_squared_error
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, OrdinalEncoder

from app.datasets.dataset_loader import SECTOR_DATASET_SPECS, load_sector_dataframe
from app.ml.preprocessing import SPLIT_DATE, add_calendar_features, get_feature_columns

ARTIFACTS_DIR = Path(__file__).resolve().parent / "artifacts"
REGISTRY_PATH = ARTIFACTS_DIR / "training_registry.json"

CONFORMAL_QUANTILE = 0.80  # 80% one-sided empirical shortfall coverage
MIN_ITEM_SAMPLES = 20
MIN_SEGMENT_SAMPLES = 30
BUFFER_METHOD = "Split-Conformal Residual Quantile (p80)"


def _safe_mape(y_true: np.ndarray, y_pred: np.ndarray) -> tuple[float | None, int]:
    """Compute MAPE safely excluding zero actuals; returns (mape_pct, excluded_zeros)."""
    mask = y_true > 0
    excluded = int((~mask).sum())
    if mask.sum() == 0:
        return None, excluded
    return round(float(np.mean(np.abs((y_true[mask] - y_pred[mask]) / y_true[mask])) * 100.0), 2), excluded


def _compute_group_uncertainty(grp: pd.DataFrame, target_col: str) -> dict[str, Any]:
    rs = grp["rel_shortfall_pct"].dropna().to_numpy(dtype=float)
    y = grp[target_col].to_numpy(dtype=float)
    residuals = grp["residual"].to_numpy(dtype=float)
    mean_y = float(np.mean(y))
    std_y = float(np.std(y))
    q_pct = float(np.percentile(rs, CONFORMAL_QUANTILE * 100.0))
    return {
        "ai_buffer_percentage": round(max(0.0, q_pct), 2),
        "sample_count": int(len(rs)),
        "item_mae": round(float(np.mean(np.abs(residuals))), 3),
        "item_rmse": round(float(np.sqrt(np.mean(residuals ** 2))), 3),
        "residual_std": round(float(np.std(residuals)), 3),
        "cv_pct": round((std_y / mean_y) * 100.0, 2) if mean_y > 0 else 0.0,
    }


def _month_to_season(month: int) -> str:
    if month in (3, 4, 5, 6):
        return "summer"
    if month in (7, 8, 9):
        return "monsoon"
    return "winter"


def _build_uncertainty_stats(
    test_df: pd.DataFrame,
    y_test: np.ndarray,
    preds: np.ndarray,
    item_col: str,
    target_col: str,
    sector: str,
) -> dict[str, Any]:
    """Estimate item-specific prediction uncertainty strictly from chronological holdout residuals."""
    work = test_df.copy()
    work["pred"] = preds
    work["residual"] = y_test - preds
    # One-sided relative shortfall: max(0, actual - predicted) / max(predicted, 1) * 100
    work["rel_shortfall_pct"] = np.where(
        preds >= 1.0,
        np.maximum(0.0, y_test - preds) / np.maximum(preds, 1.0) * 100.0,
        np.nan,
    )
    work["day_kind"] = np.where(work["is_weekend"] == 1, "weekend", "weekday")
    work["season"] = work["month"].map(_month_to_season)

    by_item: dict[str, dict[str, Any]] = {}
    by_item_meal: dict[str, dict[str, Any]] = {}
    by_item_segment: dict[str, dict[str, Any]] = {}
    by_item_season: dict[str, dict[str, Any]] = {}

    for item_name, grp in work.groupby(item_col):
        key = str(item_name)
        valid_count = int(grp["rel_shortfall_pct"].notna().sum())
        if valid_count >= MIN_ITEM_SAMPLES:
            by_item[key] = _compute_group_uncertainty(grp, target_col)

        if sector == "retailer":
            for dk, sgrp in grp.groupby("day_kind"):
                if int(sgrp["rel_shortfall_pct"].notna().sum()) >= MIN_SEGMENT_SAMPLES:
                    by_item_segment[f"{key.lower()}|_|{dk}"] = _compute_group_uncertainty(sgrp, target_col)
                for sn, ssgrp in sgrp.groupby("season"):
                    if int(ssgrp["rel_shortfall_pct"].notna().sum()) >= MIN_SEGMENT_SAMPLES:
                        by_item_season[f"{key.lower()}|_|{dk}|{sn}"] = _compute_group_uncertainty(ssgrp, target_col)
        else:
            for meal, mgrp in grp.groupby("Meal_Type"):
                mkey = str(meal).strip().lower()
                if int(mgrp["rel_shortfall_pct"].notna().sum()) >= MIN_SEGMENT_SAMPLES:
                    by_item_meal[f"{key.lower()}|{mkey}"] = _compute_group_uncertainty(mgrp, target_col)
                for dk, sgrp in mgrp.groupby("day_kind"):
                    if int(sgrp["rel_shortfall_pct"].notna().sum()) >= MIN_SEGMENT_SAMPLES:
                        by_item_segment[f"{key.lower()}|{mkey}|{dk}"] = _compute_group_uncertainty(sgrp, target_col)
                    for sn, ssgrp in sgrp.groupby("season"):
                        if int(ssgrp["rel_shortfall_pct"].notna().sum()) >= MIN_SEGMENT_SAMPLES:
                            by_item_season[f"{key.lower()}|{mkey}|{dk}|{sn}"] = _compute_group_uncertainty(ssgrp, target_col)

    all_bufs = [v["ai_buffer_percentage"] for v in by_item.values()]
    return {
        "method": BUFFER_METHOD,
        "quantile": CONFORMAL_QUANTILE,
        "min_item_samples": MIN_ITEM_SAMPLES,
        "min_segment_samples": MIN_SEGMENT_SAMPLES,
        "by_item": by_item,
        "by_item_meal": by_item_meal,
        "by_item_segment": by_item_segment,
        "by_item_season": by_item_season,
        "buffer_summary": {
            "min_pct": round(min(all_bufs), 2) if all_bufs else None,
            "median_pct": round(float(np.median(all_bufs)), 2) if all_bufs else None,
            "max_pct": round(max(all_bufs), 2) if all_bufs else None,
        },
    }


def train_sector(sector: str) -> dict[str, Any]:
    spec = SECTOR_DATASET_SPECS[sector]
    ARTIFACTS_DIR.mkdir(parents=True, exist_ok=True)

    df = add_calendar_features(load_sector_dataframe(sector))
    cat_cols, num_cols, target_col = get_feature_columns(sector)

    train_df = df[df["Date"] < SPLIT_DATE].copy()
    test_df = df[df["Date"] >= SPLIT_DATE].copy()

    # 1. Baseline model (train-split group mean)
    group_keys = ["Store_ID", "Product_Name"] if sector == "retailer" else ["Business_ID", "Food_Item", "Meal_Type"]
    global_mean = float(train_df[target_col].mean())
    base_lookup = train_df.groupby(group_keys)[target_col].mean()
    base_pred = (
        test_df[group_keys]
        .merge(base_lookup.rename("pred").reset_index(), on=group_keys, how="left")["pred"]
        .fillna(global_mean)
        .to_numpy()
    )
    y_test = test_df[target_col].to_numpy(dtype=float)
    baseline_mae = round(float(mean_absolute_error(y_test, base_pred)), 3)
    baseline_rmse = round(float(root_mean_squared_error(y_test, base_pred)), 3)

    # 2. Sector-appropriate ML pipeline
    if sector == "retailer":
        # Grocery SKUs span wide unit scales (pieces vs kg/litres); native categorical HGB
        # with log1p target eliminates SKU-level bias across all 48 products.
        preprocessor = ColumnTransformer(
            transformers=[
                ("cat", OrdinalEncoder(handle_unknown="use_encoded_value", unknown_value=-1), cat_cols),
                ("num", "passthrough", num_cols),
            ]
        )
        hgb = HistGradientBoostingRegressor(
            max_iter=200,
            max_depth=10,
            categorical_features=list(range(len(cat_cols))),
            random_state=42,
        )
        model = TransformedTargetRegressor(regressor=hgb, func=np.log1p, inverse_func=np.expm1)
        algorithm_label = "HistGradientBoostingRegressor (log1p)"
        model_version = "2.0.0"
    else:
        preprocessor = ColumnTransformer(
            transformers=[
                ("cat", OneHotEncoder(handle_unknown="ignore", sparse_output=False), cat_cols),
                ("num", "passthrough", num_cols),
            ]
        )
        model = RandomForestRegressor(
            n_estimators=36,
            max_depth=14,
            min_samples_leaf=5,
            random_state=42,
            n_jobs=-1,
        )
        algorithm_label = "RandomForestRegressor"
        model_version = "1.1.0"

    pipeline = Pipeline([("prep", preprocessor), ("model", model)])

    feature_cols = cat_cols + num_cols
    pipeline.fit(train_df[feature_cols], train_df[target_col].to_numpy(dtype=float))

    ml_pred = np.maximum(0.0, pipeline.predict(test_df[feature_cols]))
    ml_mae = round(float(mean_absolute_error(y_test, ml_pred)), 3)
    ml_rmse = round(float(root_mean_squared_error(y_test, ml_pred)), 3)
    ml_mape, zero_excluded = _safe_mape(y_test, ml_pred)

    # 3. Empirical uncertainty / AI Buffer (%) stats from unseen holdout residuals
    item_col = spec["item_col"]
    uncertainty_stats = _build_uncertainty_stats(test_df, y_test, ml_pred, item_col, target_col, sector)

    # Store helpful default reference values per item for API inference when optional inputs omitted
    defaults: dict[str, dict[str, Any]] = {}
    for item_name, grp in df.groupby(item_col):
        entry: dict[str, Any] = {}
        for c in cat_cols:
            if c == item_col:
                continue
            entry[c] = str(grp[c].mode().iloc[0])
        for n in num_cols:
            if n in ("day_of_week", "month", "is_weekend"):
                continue
            entry[n] = round(float(grp[n].median()), 2)
        defaults[str(item_name)] = entry

    trained_at = datetime.now(timezone.utc).isoformat()
    artifact_path = ARTIFACTS_DIR / spec["model_file"]
    bundle = {
        "sector": sector,
        "model_name": f"{sector}_demand_ml",
        "model_version": model_version,
        "algorithm": algorithm_label,
        "pipeline": pipeline,
        "feature_cols": feature_cols,
        "cat_cols": cat_cols,
        "num_cols": num_cols,
        "item_col": item_col,
        "item_defaults": defaults,
        "uncertainty_stats": uncertainty_stats,
        "global_mean": round(global_mean, 2),
        "trained_at": trained_at,
        "split_date": str(SPLIT_DATE.date()),
        "metrics": {
            "train_records": int(len(train_df)),
            "test_records": int(len(test_df)),
            "baseline_mae": baseline_mae,
            "baseline_rmse": baseline_rmse,
            "mae": ml_mae,
            "rmse": ml_rmse,
            "mape": ml_mape,
            "mape_excluded_zeros": zero_excluded,
        },
    }
    joblib.dump(bundle, artifact_path, compress=3)

    buf_sum = uncertainty_stats["buffer_summary"]
    summary = {
        "sector": sector,
        "model_name": bundle["model_name"],
        "model_version": bundle["model_version"],
        "algorithm": bundle["algorithm"],
        "model_file": spec["model_file"],
        "model_file_path": str(artifact_path.relative_to(ARTIFACTS_DIR.parent.parent.parent)).replace("\\", "/"),
        "training_records": int(len(train_df)),
        "test_records": int(len(test_df)),
        "baseline_mae": baseline_mae,
        "baseline_rmse": baseline_rmse,
        "mae": ml_mae,
        "rmse": ml_rmse,
        "mape": ml_mape,
        "mape_excluded_zeros": zero_excluded,
        "buffer_method": BUFFER_METHOD,
        "buffer_range_pct": buf_sum,
        "trained_at": trained_at,
        "model_status": "trained",
        "items_count": len(defaults),
        "artifact_size_mb": round(artifact_path.stat().st_size / (1024 * 1024), 2),
    }
    print(
        f"[TRAINED] {sector:10s} | v{model_version} | train={len(train_df):,} test={len(test_df):,} | "
        f"MAE={ml_mae} (base {baseline_mae}) RMSE={ml_rmse} MAPE={ml_mape}% | "
        f"AI Buffer p80={buf_sum['min_pct']}..{buf_sum['max_pct']}% (med {buf_sum['median_pct']}%) | "
        f"file={summary['artifact_size_mb']} MB"
    )
    return summary


def train_all_models() -> list[dict[str, Any]]:
    results = [train_sector(sector) for sector in ("canteen", "restaurant", "hostel", "retailer")]
    REGISTRY_PATH.write_text(json.dumps(results, indent=2), encoding="utf-8")
    return results


if __name__ == "__main__":
    train_all_models()
