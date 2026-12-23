"""Pluggable Food Demand Forecasting Service.

Architecture designed so the current mathematical historical calculation
(`HistoricalForecastService`) can be swapped for a trained ML model
(`MLForecastService`) later via the `FORECAST_PROVIDER` environment variable
with zero frontend changes.
"""

from __future__ import annotations

import math
import os
from abc import ABC, abstractmethod
from collections import defaultdict
from datetime import date as DateType, timedelta

from sqlalchemy import func, select
from sqlalchemy.orm import Session

from app.models import Food, HistoricalData, Preparation, Sales
from app.schemas.demand import (
    DemandForecastRequest,
    DemandForecastResponse,
    HistoricalRateOut,
    HistoricalSalesBarPoint,
)
from app.services.common import ensure_food_exists

SURPLUS_RATIO_THRESHOLD = 1.15  # > 15% above recommended triggers a potential surplus warning


class BaseForecastService(ABC):
    """Abstract interface implemented by both historical and future ML forecasters."""

    @abstractmethod
    def get_historical_rate(
        self,
        db: Session,
        organization_id: int,
        food_id: int,
        meal_type: str,
        prediction_date: DateType,
        historical_period: int = 30,
    ) -> HistoricalRateOut:
        """Return historical demand rate and daily sales stats for the selected food item."""

    @abstractmethod
    def forecast(
        self,
        db: Session,
        organization_id: int,
        request: DemandForecastRequest,
    ) -> DemandForecastResponse:
        """Calculate recommended plate preparation for the requested parameters."""


def _compute_plate_metrics(
    expected_people: int,
    demand_rate: float,
) -> tuple[float, int]:
    """Compute base plates and ceiling-rounded recommended plates safely."""
    base_plates = round(expected_people * demand_rate, 2)
    # Guard against binary float artifacts like 170.00000000000003 before ceil()
    raw_total = round(expected_people * demand_rate, 9)
    recommended_plates = int(math.ceil(raw_total))
    return base_plates, recommended_plates


class HistoricalForecastService(BaseForecastService):
    """Current implementation using SQLite historical sales records and deterministic math."""

    def _load_matching_records(
        self,
        db: Session,
        food: Food,
        meal_type: str,
        prediction_date: DateType,
        historical_period: int,
    ) -> tuple[list[tuple[DateType, float, int]], bool, str]:
        """Collect (date, qty_sold, customer_count) rows matching food & meal context."""
        ref_end = min(prediction_date, DateType.today())
        ref_start = ref_end - timedelta(days=historical_period)
        target_weekday = prediction_date.weekday()

        # 1. Prefer historical_data table (has explicit meal_type)
        hist_rows = db.scalars(
            select(HistoricalData)
            .where(
                HistoricalData.organization_id == food.organization_id,
                HistoricalData.food_id == food.id,
                func.lower(HistoricalData.meal_type) == meal_type.strip().lower(),
                HistoricalData.date >= ref_start,
                HistoricalData.date <= ref_end,
            )
            .order_by(HistoricalData.date.asc())
        ).all()

        # 2. Fall back to operational sales table if historical_data has no rows in range
        source_rows: list[tuple[DateType, float, int]] = []
        if hist_rows:
            source_rows = [(h.date, float(h.quantity_sold), int(h.customer_count)) for h in hist_rows]
        else:
            prep_dates = set(
                db.scalars(
                    select(Preparation.date).where(
                        Preparation.organization_id == food.organization_id,
                        Preparation.food_id == food.id,
                        func.lower(Preparation.meal_type) == meal_type.strip().lower(),
                        Preparation.date >= ref_start,
                        Preparation.date <= ref_end,
                    )
                ).all()
            )
            sales_rows = db.scalars(
                select(Sales)
                .where(
                    Sales.organization_id == food.organization_id,
                    Sales.food_id == food.id,
                    Sales.date >= ref_start,
                    Sales.date <= ref_end,
                )
                .order_by(Sales.date.asc())
            ).all()

            if prep_dates:
                matched_sales = [s for s in sales_rows if s.date in prep_dates]
                chosen = matched_sales if matched_sales else sales_rows
            else:
                chosen = sales_rows

            source_rows = [(s.date, float(s.quantity_sold), int(s.customer_count)) for s in chosen]

        if not source_rows:
            return [], False, "Historical Average"

        # Prefer matching weekdays when at least 2 matching weekday records exist
        weekday_rows = [r for r in source_rows if r[0].weekday() == target_weekday]
        if len(weekday_rows) >= 2:
            return weekday_rows, True, "Historical Weekday Average"

        return source_rows, False, "Historical Average"

    def _build_comparison_series(
        self,
        records: list[tuple[DateType, float, int]],
    ) -> tuple[list[HistoricalSalesBarPoint], float | None]:
        """Group daily totals for Recharts comparison and compute average daily sales."""
        daily: dict[DateType, list[float | int]] = defaultdict(lambda: [0.0, 0])
        for dt, sold, customers in records:
            daily[dt][0] = float(daily[dt][0]) + sold
            daily[dt][1] = int(daily[dt][1]) + customers

        points: list[HistoricalSalesBarPoint] = []
        for dt in sorted(daily.keys())[-14:]:
            sold_val = round(float(daily[dt][0]), 2)
            cust_val = int(daily[dt][1])
            rate_val = round(sold_val / cust_val, 4) if cust_val > 0 else 0.0
            points.append(
                HistoricalSalesBarPoint(
                    date=dt.isoformat(),
                    quantity_sold=sold_val,
                    customer_count=cust_val,
                    demand_rate=rate_val,
                )
            )

        if not daily:
            return points, None
        avg_daily = round(sum(float(v[0]) for v in daily.values()) / len(daily), 2)
        return points, avg_daily

    def get_historical_rate(
        self,
        db: Session,
        organization_id: int,
        food_id: int,
        meal_type: str,
        prediction_date: DateType,
        historical_period: int = 30,
    ) -> HistoricalRateOut:
        food = ensure_food_exists(db, food_id, organization_id)
        records, weekday_matched, method = self._load_matching_records(
            db, food, meal_type, prediction_date, historical_period
        )
        points, avg_daily = self._build_comparison_series(records)

        total_sold = sum(r[1] for r in records)
        total_customers = sum(r[2] for r in records)

        if not records or total_customers <= 0:
            return HistoricalRateOut(
                food_id=food.id,
                food_item=food.name,
                meal_type=meal_type,
                historical_period=historical_period,
                historical_demand_rate=None,
                average_daily_sales=avg_daily,
                total_quantity_sold=round(total_sold, 2),
                total_customer_count=total_customers,
                records_analyzed=len(records),
                weekday_matched=False,
                insufficient_data=True,
                calculation_method="Insufficient Data",
                warning=(
                    f"Insufficient historical sales records for {food.name} ({meal_type}) "
                    f"in the last {historical_period} days. Record sales or upload historical CSV data first."
                ),
                historical_comparison=points,
            )

        rate = round(total_sold / total_customers, 4)
        return HistoricalRateOut(
            food_id=food.id,
            food_item=food.name,
            meal_type=meal_type,
            historical_period=historical_period,
            historical_demand_rate=rate,
            average_daily_sales=avg_daily,
            total_quantity_sold=round(total_sold, 2),
            total_customer_count=total_customers,
            records_analyzed=len(records),
            weekday_matched=weekday_matched,
            insufficient_data=False,
            calculation_method=method,
            warning=None,
            historical_comparison=points,
        )

    def forecast(
        self,
        db: Session,
        organization_id: int,
        request: DemandForecastRequest,
    ) -> DemandForecastResponse:
        food = ensure_food_exists(db, request.food_id, organization_id)
        hist = self.get_historical_rate(
            db=db,
            organization_id=organization_id,
            food_id=food.id,
            meal_type=request.meal_type,
            prediction_date=request.prediction_date,
            historical_period=request.historical_period,
        )

        # Look up existing planned preparation in DB if user didn't pass one explicitly
        planned = request.planned_preparation
        if planned is None:
            db_planned = db.scalar(
                select(func.sum(Preparation.quantity_prepared)).where(
                    Preparation.organization_id == organization_id,
                    Preparation.food_id == food.id,
                    func.lower(Preparation.meal_type) == request.meal_type.strip().lower(),
                    Preparation.date == request.prediction_date,
                )
            )
            if db_planned is not None:
                planned = round(float(db_planned), 2)

        if hist.historical_demand_rate is None:
            return DemandForecastResponse(
                expected_people=request.expected_people,
                food_id=food.id,
                food_item=food.name,
                meal_type=request.meal_type,
                prediction_date=request.prediction_date,
                historical_period=request.historical_period,
                historical_demand_rate=None,
                base_plates=None,
                recommended_plates=None,
                calculation_method="Insufficient Data",
                insufficient_data=True,
                warning=hist.warning,
                records_analyzed=hist.records_analyzed,
                weekday_matched=False,
                average_daily_sales=hist.average_daily_sales,
                planned_preparation=planned,
                explanation=(
                    f"No valid customer-based sales records were found for {food.name} "
                    f"({request.meal_type}) in the last {request.historical_period} days. "
                    f"Add sales records or upload historical CSV data to calculate demand automatically."
                ),
                historical_comparison=hist.historical_comparison,
            )

        rate = hist.historical_demand_rate
        method = hist.calculation_method
        warning = None
        insufficient_data = False

        base_plates, recommended_plates = _compute_plate_metrics(
            expected_people=request.expected_people,
            demand_rate=rate,
        )

        comp_status = None
        comp_diff = None
        comp_msg = None
        if planned is not None:
            comp_diff = round(planned - recommended_plates, 2)
            if planned < recommended_plates:
                comp_status = "shortage"
                comp_msg = (
                    f"Shortage warning: planned preparation ({planned:g} plates) is "
                    f"{abs(comp_diff):g} plate(s) below the recommended {recommended_plates} plates."
                )
            elif planned > recommended_plates * SURPLUS_RATIO_THRESHOLD:
                comp_status = "surplus"
                comp_msg = (
                    f"Potential surplus warning: planned preparation ({planned:g} plates) is "
                    f"{comp_diff:g} plate(s) above the recommended {recommended_plates} plates (>15% extra)."
                )
            else:
                comp_status = "balanced"
                comp_msg = (
                    f"Balanced plan: planned preparation ({planned:g} plates) aligns closely "
                    f"with the recommended {recommended_plates} plates."
                )

        explanation = (
            f"Expected {request.expected_people} people × {rate * 100:.1f}% demand rate "
            f"= {base_plates:g} plates ({recommended_plates} recommended plates, "
            f"rounded up to the nearest whole plate)."
        )

        return DemandForecastResponse(
            expected_people=request.expected_people,
            food_id=food.id,
            food_item=food.name,
            meal_type=request.meal_type,
            prediction_date=request.prediction_date,
            historical_period=request.historical_period,
            historical_demand_rate=rate,
            base_plates=base_plates,
            recommended_plates=recommended_plates,
            calculation_method=method,
            insufficient_data=insufficient_data,
            warning=warning,
            records_analyzed=hist.records_analyzed,
            weekday_matched=hist.weekday_matched,
            average_daily_sales=hist.average_daily_sales,
            planned_preparation=planned,
            comparison_status=comp_status,
            comparison_diff=comp_diff,
            comparison_message=comp_msg,
            explanation=explanation,
            historical_comparison=hist.historical_comparison,
        )


class MLForecastService(BaseForecastService):
    """Reserved placeholder for future trained AI/ML model integration.

    Do not implement training or fake predictions here. Replace methods once a
    real trained model artifact is ready, then set FORECAST_PROVIDER=ml.
    """

    def get_historical_rate(
        self,
        db: Session,
        organization_id: int,
        food_id: int,
        meal_type: str,
        prediction_date: DateType,
        historical_period: int = 30,
    ) -> HistoricalRateOut:
        raise NotImplementedError("MLForecastService is reserved for future model integration.")

    def forecast(
        self,
        db: Session,
        organization_id: int,
        request: DemandForecastRequest,
    ) -> DemandForecastResponse:
        raise NotImplementedError("MLForecastService is reserved for future model integration.")


def get_forecast_service(provider: str | None = None) -> BaseForecastService:
    """Factory returning the configured forecasting implementation."""
    selected = (provider or os.getenv("FORECAST_PROVIDER", "historical")).strip().lower()
    if selected == "ml":
        return MLForecastService()
    return HistoricalForecastService()
