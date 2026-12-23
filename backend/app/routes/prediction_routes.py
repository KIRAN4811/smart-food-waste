"""ML-powered demand prediction endpoints with AI-generated uncertainty buffers."""

from __future__ import annotations

from datetime import date as DateType
from typing import Literal

import jwt
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.datasets.dataset_loader import normalize_sector
from app.ml.model_manager import predict_demand_for_item
from app.models import DemandPrediction, Food, User
from app.services.auth_service import JWT_ALGORITHM, JWT_SECRET_KEY, get_current_user

router = APIRouter(prefix="/api/predictions", tags=["ML Predictions"])


def _get_optional_user(request: Request, db: Session = Depends(get_db)) -> User | None:
    """Resolve authenticated user if a valid Bearer JWT is sent; otherwise None."""
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None
    token = auth_header.removeprefix("Bearer ").strip()
    if not token:
        return None
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        sub = payload.get("sub")
        if sub is None:
            return None
        user_id = int(sub)
    except (jwt.PyJWTError, ValueError, TypeError):
        return None
    user = db.get(User, user_id)
    if not user or user.account_status.lower() != "active":
        return None
    return user


class SinglePredictionRequest(BaseModel):
    sector: str = Field(default="canteen", description="canteen | restaurant | hostel | hotel | retailer | grocery")
    item_name: str = Field(..., min_length=1, max_length=120)
    prediction_date: DateType = Field(default_factory=DateType.today)
    expected_people: int | None = Field(default=None, gt=0, le=50000)
    meal_type: str | None = Field(default=None)
    business_id: str | None = Field(default=None)
    promotion: Literal["Yes", "No"] = "No"
    festival_or_holiday: Literal["Yes", "No"] = "No"
    save: bool = False


class BulkPredictionRequest(BaseModel):
    sector: str = Field(default="canteen")
    item_names: list[str] = Field(..., min_length=1, max_length=100)
    prediction_date: DateType = Field(default_factory=DateType.today)
    expected_people: int | None = Field(default=None, gt=0, le=50000)
    meal_type: str | None = Field(default=None)
    business_id: str | None = Field(default=None)
    promotion: Literal["Yes", "No"] = "No"
    festival_or_holiday: Literal["Yes", "No"] = "No"
    save: bool = False


def _resolve_sector(requested: str, current_user: User | None) -> str:
    # Authenticated users always predict strictly within their own organization's portal
    if current_user is not None and current_user.organization_type:
        return normalize_sector(current_user.organization_type)
    return normalize_sector(requested)


@router.post("/demand", summary="Run ML demand prediction with AI-generated uncertainty buffer")
def predict_single_demand(
    payload: SinglePredictionRequest,
    current_user: User | None = Depends(_get_optional_user),
    db: Session = Depends(get_db),
):
    try:
        sector = _resolve_sector(payload.sector, current_user)
        res = predict_demand_for_item(
            sector=sector,
            item_name=payload.item_name,
            prediction_date=payload.prediction_date,
            expected_people=payload.expected_people,
            meal_type=payload.meal_type,
            business_id=payload.business_id,
            promotion=payload.promotion,
            festival_or_holiday=payload.festival_or_holiday,
        )
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    saved_id: int | None = None
    if (
        current_user is not None
        and payload.save
        and not res["insufficient_data"]
        and res["predicted_demand"] is not None
        and res["ai_buffer_percentage"] is not None
    ):
        food = db.scalar(
            select(Food).where(
                Food.organization_id == current_user.organization_id,
                func.lower(Food.name) == res["item_name"].strip().lower(),
            )
        )
        if food is not None:
            people_val = payload.expected_people or 100
            rate = round(res["predicted_demand"] / people_val, 4) if people_val > 0 else 0.0
            record = DemandPrediction(
                organization_id=current_user.organization_id,
                prediction_date=payload.prediction_date,
                food_id=food.id,
                meal_type=res.get("meal_type") or payload.meal_type or "Lunch",
                expected_people=people_val,
                historical_demand_rate=rate,
                buffer_percentage=min(50.0, float(res["ai_buffer_percentage"])),
                base_plates=float(res["predicted_demand"]),
                buffer_plates=float(res["buffer_quantity"] or 0.0),
                recommended_plates=int(res["recommended_preparation_quantity"] or res["predicted_demand"]),
                calculation_method=f"ML + {res.get('buffer_method') or 'Conformal Buffer'}",
                model_version=res.get("model_version"),
            )
            db.add(record)
            db.commit()
            db.refresh(record)
            saved_id = record.id

    return {
        "food_item": res["item_name"],
        "sector": sector,
        "meal_type": res.get("meal_type") or payload.meal_type,
        "unit": res.get("unit", "plates"),
        "predicted_demand": res["predicted_demand"],
        "ai_buffer_percentage": res["ai_buffer_percentage"],
        "buffer_quantity": res["buffer_quantity"],
        "recommended_preparation_quantity": res["recommended_preparation_quantity"],
        "recommended_quantity": res["recommended_preparation_quantity"],
        "buffer_method": res.get("buffer_method"),
        "buffer_basis": res.get("buffer_basis"),
        "uncertainty_sample_count": res.get("uncertainty_sample_count", 0),
        "item_mae": res.get("item_mae"),
        "status": res["status"],
        "insufficient_data": res["insufficient_data"],
        "warning": res.get("message"),
        "model_name": res.get("model_name"),
        "model_version": res.get("model_version"),
        "algorithm": res.get("algorithm"),
        "prediction_date": str(payload.prediction_date),
        "expected_people": payload.expected_people,
        "authenticated": current_user is not None,
        "saved_prediction_id": saved_id,
    }


@router.post("/bulk", summary="Run ML demand predictions with item-specific AI-generated buffers")
def predict_bulk_demand(
    payload: BulkPredictionRequest,
    current_user: User | None = Depends(_get_optional_user),
    db: Session = Depends(get_db),
):
    try:
        sector = _resolve_sector(payload.sector, current_user)
    except ValueError as exc:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail=str(exc)) from exc

    seen: set[str] = set()
    unique_items: list[str] = []
    for raw in payload.item_names:
        cleaned = raw.strip()
        if cleaned and cleaned.lower() not in seen:
            seen.add(cleaned.lower())
            unique_items.append(cleaned)

    food_map: dict[str, Food] = {}
    if current_user is not None and payload.save:
        food_rows = db.scalars(
            select(Food).where(Food.organization_id == current_user.organization_id)
        ).all()
        food_map = {f.name.strip().lower(): f for f in food_rows}

    results = []
    model_name = None
    model_version = None
    algorithm = None
    buffer_method = None
    saved_count = 0

    try:
        for item_name in unique_items:
            res = predict_demand_for_item(
                sector=sector,
                item_name=item_name,
                prediction_date=payload.prediction_date,
                expected_people=payload.expected_people,
                meal_type=payload.meal_type,
                business_id=payload.business_id,
                promotion=payload.promotion,
                festival_or_holiday=payload.festival_or_holiday,
            )
            model_name = model_name or res.get("model_name")
            model_version = model_version or res.get("model_version")
            algorithm = algorithm or res.get("algorithm")
            buffer_method = buffer_method or res.get("buffer_method")

            if (
                payload.save
                and current_user is not None
                and not res["insufficient_data"]
                and res["predicted_demand"] is not None
                and res["ai_buffer_percentage"] is not None
            ):
                food = food_map.get(res["item_name"].strip().lower())
                if food is not None:
                    people_val = payload.expected_people or 100
                    record = DemandPrediction(
                        organization_id=current_user.organization_id,
                        prediction_date=payload.prediction_date,
                        food_id=food.id,
                        meal_type=res.get("meal_type") or payload.meal_type or "Lunch",
                        expected_people=people_val,
                        historical_demand_rate=round(res["predicted_demand"] / people_val, 4),
                        buffer_percentage=min(50.0, float(res["ai_buffer_percentage"])),
                        base_plates=float(res["predicted_demand"]),
                        buffer_plates=float(res["buffer_quantity"] or 0.0),
                        recommended_plates=int(res["recommended_preparation_quantity"] or res["predicted_demand"]),
                        calculation_method=f"ML + {res.get('buffer_method') or 'Conformal Buffer'}",
                        model_version=res.get("model_version"),
                    )
                    db.add(record)
                    saved_count += 1

            results.append(
                {
                    "food_item": res["item_name"],
                    "sector": sector,
                    "meal_type": res.get("meal_type") or payload.meal_type,
                    "unit": res.get("unit", "plates"),
                    "predicted_demand": res["predicted_demand"],
                    "ai_buffer_percentage": res["ai_buffer_percentage"],
                    "buffer_quantity": res["buffer_quantity"],
                    "recommended_preparation_quantity": res["recommended_preparation_quantity"],
                    "recommended_quantity": res["recommended_preparation_quantity"],
                    "buffer_method": res.get("buffer_method"),
                    "buffer_basis": res.get("buffer_basis"),
                    "uncertainty_sample_count": res.get("uncertainty_sample_count", 0),
                    "item_mae": res.get("item_mae"),
                    "insufficient_data": res["insufficient_data"],
                    "status": res["status"],
                    "warning": res.get("message"),
                }
            )
    except FileNotFoundError as exc:
        raise HTTPException(status_code=status.HTTP_503_SERVICE_UNAVAILABLE, detail=str(exc)) from exc

    if saved_count > 0:
        db.commit()

    return {
        "sector": sector,
        "prediction_date": str(payload.prediction_date),
        "expected_people": payload.expected_people,
        "model_name": model_name,
        "model_version": model_version,
        "algorithm": algorithm,
        "buffer_method": buffer_method,
        "total_items": len(results),
        "authenticated": current_user is not None,
        "saved_count": saved_count,
        "results": results,
    }


@router.get("/history", summary="List authenticated organization's saved demand predictions")
def list_ml_prediction_history(
    limit: int = Query(default=50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(DemandPrediction)
        .options(joinedload(DemandPrediction.food))
        .where(DemandPrediction.organization_id == current_user.organization_id)
        .order_by(DemandPrediction.id.desc())
        .limit(limit)
    ).all()
    return {
        "total": len(rows),
        "predictions": [
            {
                "id": r.id,
                "prediction_date": str(r.prediction_date),
                "food_id": r.food_id,
                "food_name": r.food.name if r.food else None,
                "meal_type": r.meal_type,
                "expected_people": r.expected_people,
                "predicted_demand": int(round(r.base_plates)),
                "historical_demand_rate": r.historical_demand_rate,
                "ai_buffer_percentage": r.buffer_percentage,
                "buffer_quantity": r.buffer_plates,
                "recommended_quantity": r.recommended_plates,
                "recommended_preparation_quantity": r.recommended_plates,
                "model_version": r.model_version,
                "calculation_method": r.calculation_method,
                "created_at": r.created_at.isoformat() if r.created_at else None,
            }
            for r in rows
        ],
    }
