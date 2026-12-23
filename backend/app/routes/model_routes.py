"""ML model registry, evaluation metrics, status, and training API routes."""

from __future__ import annotations

import json
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel

from app.datasets.dataset_loader import SECTOR_DATASET_SPECS, normalize_sector
from app.ml.model_manager import (
    ARTIFACTS_DIR,
    REGISTRY_PATH,
    clear_model_cache,
    get_training_registry,
)
from app.ml.train_model import train_all_models, train_sector
from app.models import User
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/api/models", tags=["ML Models"])


class TrainRequest(BaseModel):
    sector: Literal["all", "canteen", "restaurant", "hostel", "hotel", "retailer", "grocery"] = "all"


@router.get("", summary="List all trained ML demand models and metadata")
def list_models():
    registry = get_training_registry()
    models = []
    for entry in registry:
        artifact = ARTIFACTS_DIR / entry["model_file"]
        models.append({**entry, "artifact_exists": artifact.exists()})
    return {"total_models": len(models), "models": models}


@router.get("/status", summary="Health and readiness status of all four sector Joblib models")
def get_models_status():
    registry = get_training_registry()
    reg_map = {r["sector"]: r for r in registry}
    statuses = []
    all_ready = True
    for key, spec in SECTOR_DATASET_SPECS.items():
        artifact = ARTIFACTS_DIR / spec["model_file"]
        entry = reg_map.get(key)
        ready = artifact.exists() and entry is not None
        if not ready:
            all_ready = False
        statuses.append(
            {
                "sector": key,
                "model_name": entry["model_name"] if entry else f"{key}_demand_rf",
                "model_file": spec["model_file"],
                "artifact_exists": artifact.exists(),
                "model_status": "trained" if ready else "missing",
                "algorithm": entry["algorithm"] if entry else None,
                "model_version": entry["model_version"] if entry else None,
                "trained_at": entry["trained_at"] if entry else None,
                "training_records": entry["training_records"] if entry else 0,
            }
        )
    return {
        "status": "ready" if all_ready else "incomplete",
        "all_models_ready": all_ready,
        "models": statuses,
    }


@router.get("/metrics", summary="Get chronological test evaluation metrics (MAE, RMSE, MAPE vs baseline)")
def get_models_metrics():
    registry = get_training_registry()
    return {
        "split_strategy": "Chronological holdout (train < 2026-07-01, test >= 2026-07-01)",
        "metrics": [
            {
                "sector": r["sector"],
                "model_name": r["model_name"],
                "model_version": r["model_version"],
                "algorithm": r["algorithm"],
                "training_records": r["training_records"],
                "test_records": r["test_records"],
                "baseline_mae": r["baseline_mae"],
                "baseline_rmse": r["baseline_rmse"],
                "mae": r["mae"],
                "rmse": r["rmse"],
                "mape": r["mape"],
                "mape_excluded_zeros": r.get("mape_excluded_zeros", 0),
                "buffer_method": r.get("buffer_method"),
                "buffer_range_pct": r.get("buffer_range_pct"),
                "trained_at": r["trained_at"],
                "artifact_size_mb": r.get("artifact_size_mb"),
                "items_count": r.get("items_count"),
            }
            for r in registry
        ],
    }


@router.post("/train", summary="Train or retrain one or all sector Random Forest models")
def trigger_training(
    payload: TrainRequest,
    _current_user: User = Depends(get_current_user),
):
    try:
        if payload.sector == "all":
            results = train_all_models()
        else:
            key = normalize_sector(payload.sector)
            single = train_sector(key)
            existing = [r for r in get_training_registry() if r["sector"] != key]
            results = existing + [single]
            REGISTRY_PATH.write_text(json.dumps(results, indent=2), encoding="utf-8")
        clear_model_cache()
        return {
            "message": f"Successfully trained model(s) for '{payload.sector}'.",
            "models": results,
        }
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
