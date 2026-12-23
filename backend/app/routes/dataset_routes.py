"""Dataset registry, inspection, and validation API routes."""

from __future__ import annotations

from datetime import datetime, timezone
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, status

from app.datasets.dataset_loader import (
    SECTOR_DATASET_SPECS,
    inspect_all_datasets,
    normalize_sector,
)
from app.models import User
from app.services.auth_service import get_current_user

router = APIRouter(prefix="/api/datasets", tags=["Datasets"])

_LAST_INSPECTION_CACHE: dict[str, Any] = {
    "datasets": None,
    "imported_at": None,
}


def _get_datasets_cached(force_refresh: bool = False) -> tuple[list[dict[str, Any]], str]:
    if force_refresh or _LAST_INSPECTION_CACHE["datasets"] is None:
        _LAST_INSPECTION_CACHE["datasets"] = inspect_all_datasets()
        _LAST_INSPECTION_CACHE["imported_at"] = datetime.now(timezone.utc).isoformat()
    return _LAST_INSPECTION_CACHE["datasets"], _LAST_INSPECTION_CACHE["imported_at"]


@router.get("", summary="List all four sector dataset registries")
def list_datasets():
    datasets, imported_at = _get_datasets_cached(False)
    return {
        "datasets": datasets,
        "last_checked_at": imported_at,
    }


@router.get("/summary", summary="Aggregate record and item summary across all four CSV datasets")
def get_datasets_summary():
    datasets, imported_at = _get_datasets_cached(False)
    total_records = sum(int(d.get("total_records", 0)) for d in datasets)
    total_items = sum(int(d.get("total_items", 0)) for d in datasets)
    total_size_mb = round(sum(float(d.get("file_size_mb", 0.0)) for d in datasets), 2)
    validated_count = sum(1 for d in datasets if d.get("validation_status") == "validated")

    return {
        "total_datasets": len(datasets),
        "validated_datasets": validated_count,
        "total_records": total_records,
        "total_items": total_items,
        "total_size_mb": total_size_mb,
        "last_checked_at": imported_at,
        "sectors": [
            {
                "dataset_name": d["dataset_name"],
                "business_type": d["business_type"],
                "source_file": d["source_file"],
                "total_records": d["total_records"],
                "total_items": d["total_items"],
                "date_min": d.get("date_min"),
                "date_max": d.get("date_max"),
                "file_size_mb": d.get("file_size_mb"),
                "missing_values": d.get("missing_values"),
                "validation_status": d["validation_status"],
                "dataset_version": d["dataset_version"],
            }
            for d in datasets
        ],
    }


@router.get("/status", summary="Check availability and validation status of all sector CSVs")
def get_datasets_status():
    datasets, imported_at = _get_datasets_cached(False)
    all_ready = all(d.get("exists") and d.get("validation_status") == "validated" for d in datasets)
    return {
        "status": "ready" if all_ready else "degraded",
        "all_validated": all_ready,
        "last_checked_at": imported_at,
        "datasets": [
            {
                "business_type": d["business_type"],
                "dataset_name": d["dataset_name"],
                "exists": d.get("exists", False),
                "total_records": d.get("total_records", 0),
                "total_items": d.get("total_items", 0),
                "validation_status": d.get("validation_status"),
            }
            for d in datasets
        ],
    }


@router.post("/import", summary="Re-read and validate all four CSV datasets (repeatable & idempotent)")
def import_datasets(
    sector: str | None = None,
    _current_user: User = Depends(get_current_user),
):
    if sector:
        try:
            key = normalize_sector(sector)
        except ValueError as exc:
            raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc
        if key not in SECTOR_DATASET_SPECS:
            raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Unknown sector: {sector}")

    datasets, imported_at = _get_datasets_cached(force_refresh=True)
    filtered = [d for d in datasets if not sector or d["business_type"] == normalize_sector(sector)]
    return {
        "message": "Dataset inspection and validation completed cleanly without duplicates.",
        "imported_at": imported_at,
        "total_records": sum(int(d.get("total_records", 0)) for d in filtered),
        "total_items": sum(int(d.get("total_items", 0)) for d in filtered),
        "datasets": filtered,
    }
