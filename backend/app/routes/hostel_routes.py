"""Hostel portal historical meal dataset endpoints (Breakfast, Lunch, Dinner).

Reads strictly from `datasets/hotel/data/hotel.csv` (200,750 historical rows) using
server-side filtering, sorting, and pagination — never modifying the original CSV
and never sending all 200,750 records to the frontend at once.
"""

from __future__ import annotations

import math
from typing import Literal

import jwt
import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from sqlalchemy.orm import Session

from app.database import get_db
from app.datasets.dataset_loader import load_sector_dataframe
from app.models import User
from app.services.auth_service import JWT_ALGORITHM, JWT_SECRET_KEY

router = APIRouter(prefix="/api/hostel/meals", tags=["Hostel Portal"])

_HOTEL_DF_CACHE: pd.DataFrame | None = None

SORTABLE_COLUMNS = {
    "Date",
    "Food_Item",
    "Business_ID",
    "Room_Occupancy_Rate",
    "Expected_Meal_Participants",
    "Actual_Meal_Participants",
    "Actual_Demand",
    "Portions_Prepared",
    "Portions_Served",
    "Leftover_Portions",
    "Waste_Portions",
}

def _get_hotel_df() -> pd.DataFrame:
    global _HOTEL_DF_CACHE
    if _HOTEL_DF_CACHE is None:
        df = load_sector_dataframe("hostel")
        df["Date_Str"] = df["Date"].dt.strftime("%Y-%m-%d")
        _HOTEL_DF_CACHE = df
    return _HOTEL_DF_CACHE


def _check_cross_portal(request: Request, db: Session = Depends(get_db)) -> None:
    """If a Bearer JWT is present, deny non-hostel accounts with HTTP 403."""
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return
    token = auth_header.removeprefix("Bearer ").strip()
    if not token:
        return
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        user_id = int(payload.get("sub", ""))
    except (jwt.PyJWTError, ValueError, TypeError):
        return
    user = db.get(User, user_id)
    if user and user.organization_type not in ("hostel", "hotel"):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access denied. Hostel historical records are restricted to Hostel accounts (signed in as '{user.organization_type}').",
        )


def _query_meal_slot(
    meal_type: Literal["Breakfast", "Lunch", "Dinner"],
    search: str | None,
    start_date: str | None,
    end_date: str | None,
    business_id: str | None,
    sort_by: str,
    sort_dir: Literal["asc", "desc"],
    page: int,
    page_size: int,
) -> dict[str, object]:
    df = _get_hotel_df()
    slot_df = df[df["Meal_Type"] == meal_type]
    total_meal_records = int(len(slot_df))

    if total_meal_records == 0:
        return {
            "meal_type": meal_type,
            "source": "datasets/hotel/data/hotel.csv",
            "total_meal_records": 0,
            "filtered_records": 0,
            "unique_food_items_count": 0,
            "unique_food_items": [],
            "businesses": [],
            "date_min": None,
            "date_max": None,
            "page": page,
            "page_size": page_size,
            "total_pages": 0,
            "records": [],
        }

    unique_items = sorted(str(x) for x in slot_df["Food_Item"].dropna().unique().tolist())
    businesses = sorted(str(x) for x in slot_df["Business_ID"].dropna().unique().tolist())
    date_min = str(slot_df["Date_Str"].min())
    date_max = str(slot_df["Date_Str"].max())

    filtered = slot_df
    if search and search.strip():
        needle = search.strip().lower()
        filtered = filtered[filtered["Food_Item"].str.lower().str.contains(needle, na=False, regex=False)]
    if start_date and start_date.strip():
        filtered = filtered[filtered["Date_Str"] >= start_date.strip()]
    if end_date and end_date.strip():
        filtered = filtered[filtered["Date_Str"] <= end_date.strip()]
    if business_id and business_id.strip():
        filtered = filtered[filtered["Business_ID"] == business_id.strip()]

    filtered_count = int(len(filtered))
    sort_col = sort_by if sort_by in SORTABLE_COLUMNS else "Date"
    ascending = sort_dir == "asc"

    if filtered_count > 0:
        sorted_df = filtered.sort_values(
            by=[sort_col, "Business_ID", "Food_Item"],
            ascending=[ascending, True, True],
            kind="mergesort",
        )
        total_pages = max(1, math.ceil(filtered_count / page_size))
        safe_page = min(page, total_pages)
        start_idx = (safe_page - 1) * page_size
        page_df = sorted_df.iloc[start_idx : start_idx + page_size]

        records = [
            {
                "Business_ID": str(row.Business_ID),
                "Date": str(row.Date_Str),
                "Day": str(row.Day),
                "Total_Rooms": int(row.Total_Rooms),
                "Occupied_Rooms": int(row.Occupied_Rooms),
                "Room_Occupancy_Rate": round(float(row.Room_Occupancy_Rate), 2),
                "In_House_Guests": int(row.In_House_Guests),
                "External_Diners": int(row.External_Diners),
                "Expected_In_House_Guests": int(row.Expected_In_House_Guests),
                "Expected_External_Diners": int(row.Expected_External_Diners),
                "Expected_Meal_Participants": int(row.Expected_Meal_Participants),
                "Food_Item": str(row.Food_Item),
                "Meal_Type": str(row.Meal_Type),
                "Actual_Meal_Participants": int(row.Actual_Meal_Participants),
                "Actual_Demand": int(row.Actual_Demand),
                "Portions_Prepared": int(row.Portions_Prepared),
                "Portions_Served": int(row.Portions_Served),
                "Leftover_Portions": int(row.Leftover_Portions),
                "Waste_Portions": int(row.Waste_Portions),
            }
            for row in page_df.itertuples(index=False)
        ]
    else:
        total_pages = 0
        safe_page = 1
        records = []

    return {
        "meal_type": meal_type,
        "source": "datasets/hotel/data/hotel.csv",
        "total_meal_records": total_meal_records,
        "filtered_records": filtered_count,
        "unique_food_items_count": len(unique_items),
        "unique_food_items": unique_items,
        "businesses": businesses,
        "date_min": date_min,
        "date_max": date_max,
        "page": safe_page,
        "page_size": page_size,
        "total_pages": total_pages,
        "records": records,
    }


@router.get("/breakfast", summary="Paginated Breakfast historical records from Hostel dataset")
def get_breakfast_history(
    search: str | None = Query(default=None),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
    business_id: str | None = Query(default=None),
    sort_by: str = Query(default="Date"),
    sort_dir: Literal["asc", "desc"] = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=5, le=100),
    _: None = Depends(_check_cross_portal),
):
    return _query_meal_slot("Breakfast", search, start_date, end_date, business_id, sort_by, sort_dir, page, page_size)


@router.get("/lunch", summary="Paginated Lunch historical records from Hostel dataset")
def get_lunch_history(
    search: str | None = Query(default=None),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
    business_id: str | None = Query(default=None),
    sort_by: str = Query(default="Date"),
    sort_dir: Literal["asc", "desc"] = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=5, le=100),
    _: None = Depends(_check_cross_portal),
):
    return _query_meal_slot("Lunch", search, start_date, end_date, business_id, sort_by, sort_dir, page, page_size)


@router.get("/dinner", summary="Paginated Dinner historical records from Hostel dataset")
def get_dinner_history(
    search: str | None = Query(default=None),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
    business_id: str | None = Query(default=None),
    sort_by: str = Query(default="Date"),
    sort_dir: Literal["asc", "desc"] = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=5, le=100),
    _: None = Depends(_check_cross_portal),
):
    return _query_meal_slot("Dinner", search, start_date, end_date, business_id, sort_by, sort_dir, page, page_size)
