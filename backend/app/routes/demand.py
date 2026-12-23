"""Smart Food Demand Prediction & Plate Calculator API routes (scoped per organization)."""

import math
from datetime import date as DateType

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.ml.model_manager import predict_demand_for_item
from app.models import DemandPrediction, User
from app.schemas.demand import (
    DemandBatchForecastRequest,
    DemandBatchForecastResponse,
    DemandBatchItemOut,
    DemandForecastRequest,
    DemandForecastResponse,
    DemandPredictionOut,
    DemandSaveRequest,
    HistoricalRateOut,
    MealType,
)
from app.services.auth_service import get_current_user
from app.services.common import ensure_food_exists
from app.services.forecasting_service import get_forecast_service

router = APIRouter(prefix="/api/demand", tags=["Demand Prediction"])


def _serialize(record: DemandPrediction) -> DemandPredictionOut:
    return DemandPredictionOut(
        id=record.id,
        prediction_date=record.prediction_date,
        food_id=record.food_id,
        food_name=record.food.name if record.food else None,
        meal_type=record.meal_type,
        expected_people=record.expected_people,
        historical_demand_rate=record.historical_demand_rate,
        buffer_percentage=record.buffer_percentage,
        buffer_plates=record.buffer_plates,
        base_plates=record.base_plates,
        recommended_plates=record.recommended_plates,
        calculation_method=record.calculation_method,
        model_version=record.model_version,
        created_at=record.created_at,
    )


@router.post("/forecast", response_model=DemandForecastResponse, summary="Calculate recommended plates")
def forecast_demand(
    payload: DemandForecastRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = get_forecast_service()
    return service.forecast(db, current_user.organization_id, payload)


@router.post(
    "/forecast-batch",
    response_model=DemandBatchForecastResponse,
    summary="Calculate demand predictions and AI-generated buffers for multiple selected food items",
)
def forecast_demand_batch(
    payload: DemandBatchForecastRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    service = get_forecast_service()
    unique_ids = list(dict.fromkeys(payload.food_ids))
    sector = current_user.organization_type or "canteen"

    results: list[DemandBatchItemOut] = []
    for fid in unique_ids:
        single_req = DemandForecastRequest(
            expected_people=payload.expected_people,
            food_id=fid,
            meal_type=payload.meal_type,
            prediction_date=payload.prediction_date,
            historical_period=payload.historical_period,
            planned_preparation=payload.planned_preparation,
        )
        res = service.forecast(db, current_user.organization_id, single_req)
        ml_buf = predict_demand_for_item(
            sector=sector,
            item_name=res.food_item,
            prediction_date=payload.prediction_date,
            expected_people=payload.expected_people,
            meal_type=payload.meal_type,
        )

        if res.insufficient_data or res.recommended_plates is None or ml_buf["insufficient_data"]:
            status_label = "Insufficient Data"
            ai_buf_pct = None
            buffer_qty = None
            rec_prep_qty = None
            warning_msg = ml_buf.get("message") or res.warning
        else:
            ai_buf_pct = float(ml_buf["ai_buffer_percentage"])
            raw_buffer = res.recommended_plates * (ai_buf_pct / 100.0)
            buffer_qty = round(raw_buffer, 2)
            rec_prep_qty = max(0, int(math.ceil(round(res.recommended_plates + raw_buffer, 6))))
            warning_msg = None
            if res.comparison_status == "shortage":
                status_label = "Shortage Risk"
            elif res.comparison_status == "surplus":
                status_label = "Surplus Risk"
            else:
                status_label = "Ready"

        results.append(
            DemandBatchItemOut(
                food_id=res.food_id,
                food_item=res.food_item,
                meal_type=res.meal_type,
                predicted_demand=res.recommended_plates,
                ai_buffer_percentage=ai_buf_pct,
                buffer_quantity=buffer_qty,
                recommended_preparation_quantity=rec_prep_qty,
                buffer_method=ml_buf.get("buffer_method"),
                buffer_basis=ml_buf.get("buffer_basis"),
                historical_demand_rate=res.historical_demand_rate,
                insufficient_data=status_label == "Insufficient Data",
                status=status_label,
                warning=warning_msg,
            )
        )

    return DemandBatchForecastResponse(
        expected_people=payload.expected_people,
        prediction_date=payload.prediction_date,
        meal_type=payload.meal_type,
        historical_period=payload.historical_period,
        results=results,
    )


@router.get("/history", response_model=list[DemandPredictionOut], summary="List saved demand predictions")
def list_demand_history(
    food_id: int | None = Query(default=None, gt=0),
    meal_type: str | None = Query(default=None),
    limit: int = Query(default=50, ge=1, le=200),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    stmt = (
        select(DemandPrediction)
        .options(joinedload(DemandPrediction.food))
        .where(DemandPrediction.organization_id == current_user.organization_id)
    )
    if food_id is not None:
        stmt = stmt.where(DemandPrediction.food_id == food_id)
    if meal_type and meal_type.strip():
        stmt = stmt.where(func.lower(DemandPrediction.meal_type) == meal_type.strip().lower())
    rows = db.scalars(stmt.order_by(DemandPrediction.id.desc()).limit(limit)).all()
    return [_serialize(r) for r in rows]


@router.get(
    "/historical-rate/{food_id}",
    response_model=HistoricalRateOut,
    summary="Get historical demand rate for a food item",
)
def get_historical_rate(
    food_id: int,
    meal_type: MealType = Query(default="Lunch"),
    prediction_date: DateType | None = Query(default=None),
    historical_period: int = Query(default=30, ge=1, le=365),
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    target_date = prediction_date or DateType.today()
    service = get_forecast_service()
    return service.get_historical_rate(
        db, current_user.organization_id, food_id, meal_type, target_date, historical_period
    )


@router.post(
    "/save",
    response_model=DemandPredictionOut,
    status_code=status.HTTP_201_CREATED,
    summary="Save a demand prediction calculation to SQLite",
)
def save_demand_prediction(
    payload: DemandSaveRequest,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    food = ensure_food_exists(db, payload.food_id, current_user.organization_id)
    record = DemandPrediction(
        organization_id=current_user.organization_id,
        prediction_date=payload.prediction_date,
        food_id=food.id,
        meal_type=payload.meal_type,
        expected_people=payload.expected_people,
        historical_demand_rate=round(payload.historical_demand_rate, 4),
        buffer_percentage=0.0,
        base_plates=round(payload.base_plates, 2),
        buffer_plates=0.0,
        recommended_plates=payload.recommended_plates,
        calculation_method=payload.calculation_method.strip(),
    )
    db.add(record)
    db.commit()
    db.refresh(record)
    return DemandPredictionOut(
        id=record.id,
        prediction_date=record.prediction_date,
        food_id=record.food_id,
        food_name=food.name,
        meal_type=record.meal_type,
        expected_people=record.expected_people,
        historical_demand_rate=record.historical_demand_rate,
        base_plates=record.base_plates,
        recommended_plates=record.recommended_plates,
        calculation_method=record.calculation_method,
        created_at=record.created_at,
    )


@router.get("/{prediction_id}", response_model=DemandPredictionOut, summary="Get a saved prediction by ID")
def get_demand_prediction(
    prediction_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.scalar(
        select(DemandPrediction)
        .options(joinedload(DemandPrediction.food))
        .where(
            DemandPrediction.id == prediction_id,
            DemandPrediction.organization_id == current_user.organization_id,
        )
    )
    if not record:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Demand prediction with id={prediction_id} not found.",
        )
    return _serialize(record)


@router.delete("/{prediction_id}", summary="Delete a saved demand prediction")
def delete_demand_prediction(
    prediction_id: int,
    current_user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    record = db.get(DemandPrediction, prediction_id)
    if not record or record.organization_id != current_user.organization_id:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Demand prediction with id={prediction_id} not found.",
        )
    db.delete(record)
    db.commit()
    return {"message": f"Deleted demand prediction id={prediction_id}."}
