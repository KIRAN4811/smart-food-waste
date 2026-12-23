"""Pandas-powered CSV import service for Historical Data."""

import io
from datetime import date as DateType

import pandas as pd
from fastapi import HTTPException, status
from sqlalchemy import select
from sqlalchemy.orm import Session

from app.models import Food, HistoricalData
from app.schemas.historical_data import CSVUploadError, CSVUploadResponse

# Map flexible user-facing CSV column headers to canonical internal keys
COLUMN_ALIASES = {
    "date": "date",
    "food_id": "food_id",
    "foodid": "food_id",
    "food_name": "food_name",
    "food_item": "food_name",
    "food": "food_name",
    "item": "food_name",
    "meal_type": "meal_type",
    "meal": "meal_type",
    "quantity_prepared": "quantity_prepared",
    "prepared": "quantity_prepared",
    "qty_prepared": "quantity_prepared",
    "quantity_sold": "quantity_sold",
    "sold": "quantity_sold",
    "qty_sold": "quantity_sold",
    "customer_count": "customer_count",
    "customers": "customer_count",
    "food_cost": "food_cost",
    "cost": "food_cost",
    "leftover_quantity": "leftover_quantity",
    "leftover": "leftover_quantity",
    "leftover_qty": "leftover_quantity",
    "waste_quantity": "waste_quantity",
    "waste": "waste_quantity",
    "waste_qty": "waste_quantity",
}

REQUIRED_BASE_COLUMNS = {"date", "meal_type", "quantity_prepared", "quantity_sold"}


def _normalize_column(name: str) -> str:
    cleaned = str(name).strip().lower().replace(" ", "_").replace("-", "_")
    return COLUMN_ALIASES.get(cleaned, cleaned)


def _to_non_negative_float(value, field_name: str) -> float:
    if pd.isna(value) or str(value).strip() == "":
        return 0.0
    parsed = float(value)
    if parsed < 0:
        raise ValueError(f"{field_name} cannot be negative.")
    return parsed


def _to_non_negative_int(value, field_name: str) -> int:
    if pd.isna(value) or str(value).strip() == "":
        return 0
    parsed = int(float(value))
    if parsed < 0:
        raise ValueError(f"{field_name} cannot be negative.")
    return parsed


def import_historical_csv(db: Session, file_bytes: bytes, organization_id: int) -> CSVUploadResponse:
    """Parse a CSV file with Pandas and insert valid rows into historical_data."""
    try:
        df = pd.read_csv(io.BytesIO(file_bytes))
    except Exception as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Could not read CSV file: {exc}",
        ) from exc

    if df.empty:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="The uploaded CSV file contains no data rows.",
        )

    df.columns = [_normalize_column(col) for col in df.columns]

    missing_cols = REQUIRED_BASE_COLUMNS - set(df.columns)
    if missing_cols:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Missing required column(s): {', '.join(sorted(missing_cols))}.",
        )

    if "food_id" not in df.columns and "food_name" not in df.columns:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="CSV must include either 'food_id' or 'food_name' / 'Food Item' column.",
        )

    foods = db.scalars(select(Food).where(Food.organization_id == organization_id)).all()
    foods_by_id = {f.id: f for f in foods}
    foods_by_name = {f.name.strip().lower(): f for f in foods}

    inserted = 0
    errors: list[CSVUploadError] = []

    for idx, row in df.iterrows():
        row_num = int(idx) + 2  # +2 accounts for 1-based indexing and CSV header row
        try:
            raw_date = row.get("date")
            if pd.isna(raw_date):
                raise ValueError("Missing date.")
            parsed_date: DateType = pd.to_datetime(raw_date).date()

            # Resolve food item by food_id or case-insensitive food_name
            food = None
            if "food_id" in df.columns and not pd.isna(row.get("food_id")):
                fid = int(float(row.get("food_id")))
                food = foods_by_id.get(fid)
            if food is None and "food_name" in df.columns and not pd.isna(row.get("food_name")):
                fname = str(row.get("food_name")).strip().lower()
                food = foods_by_name.get(fname)
            if food is None:
                raise ValueError("Food item not found in foods table.")

            raw_meal = row.get("meal_type")
            if pd.isna(raw_meal) or not str(raw_meal).strip():
                raise ValueError("Missing meal_type.")
            meal_type = str(raw_meal).strip().title()
            if meal_type not in {"Breakfast", "Lunch", "Snacks", "Dinner"}:
                raise ValueError(
                    f"Invalid meal_type '{meal_type}'. Use Breakfast, Lunch, Snacks, or Dinner."
                )

            qty_prepared = _to_non_negative_float(row.get("quantity_prepared"), "quantity_prepared")
            qty_sold = _to_non_negative_float(row.get("quantity_sold"), "quantity_sold")
            customers = _to_non_negative_int(row.get("customer_count", 0), "customer_count")
            food_cost = _to_non_negative_float(row.get("food_cost", 0.0), "food_cost")
            leftover = _to_non_negative_float(row.get("leftover_quantity", 0.0), "leftover_quantity")
            waste = _to_non_negative_float(row.get("waste_quantity", 0.0), "waste_quantity")

            db.add(
                HistoricalData(
                    organization_id=organization_id,
                    date=parsed_date,
                    food_id=food.id,
                    meal_type=meal_type,
                    quantity_prepared=qty_prepared,
                    quantity_sold=qty_sold,
                    customer_count=customers,
                    food_cost=food_cost,
                    leftover_quantity=leftover,
                    waste_quantity=waste,
                )
            )
            inserted += 1
        except Exception as exc:
            errors.append(CSVUploadError(row=row_num, error=str(exc)))

    if inserted > 0:
        db.commit()

    return CSVUploadResponse(
        message=f"Processed {len(df)} row(s): {inserted} inserted, {len(errors)} skipped.",
        inserted_count=inserted,
        skipped_count=len(errors),
        errors=errors,
    )
