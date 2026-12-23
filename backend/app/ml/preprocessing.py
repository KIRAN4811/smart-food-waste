"""Leakage-free feature engineering & preprocessing for all four SmartFood AI sectors."""

from __future__ import annotations

import pandas as pd

SPLIT_DATE = pd.Timestamp("2026-07-01")  # 18 months train (2025-01..2026-06), 6 months test (2026-07..2026-12)


def add_calendar_features(df: pd.DataFrame) -> pd.DataFrame:
    out = df.copy()
    out["day_of_week"] = out["Date"].dt.dayofweek.astype(int)
    out["month"] = out["Date"].dt.month.astype(int)
    out["is_weekend"] = (out["day_of_week"] >= 5).astype(int)
    return out


def get_feature_columns(sector: str) -> tuple[list[str], list[str], str]:
    """Return (categorical_cols, numeric_cols, target_col) strictly free of data leakage."""
    if sector in ("canteen", "restaurant"):
        return (
            ["Business_ID", "Food_Item", "Meal_Type"],
            ["Number_of_People", "day_of_week", "month", "is_weekend"],
            "Actual_Demand",
        )
    if sector == "hostel":
        return (
            ["Business_ID", "Food_Item", "Meal_Type"],
            [
                "Total_Rooms",
                "Expected_In_House_Guests",
                "Expected_External_Diners",
                "Expected_Meal_Participants",
                "day_of_week",
                "month",
                "is_weekend",
            ],
            "Actual_Demand",
        )
    if sector == "retailer":
        return (
            ["Store_ID", "Product_Name", "Category", "Unit", "Promotion", "Festival_or_Holiday"],
            ["Number_of_Customers", "day_of_week", "month", "is_weekend"],
            "Actual_Demand",
        )
    raise ValueError(f"Unsupported sector for features: {sector}")
