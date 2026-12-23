"""Loader for the four actual SmartFood AI sector CSV datasets."""

from pathlib import Path
from typing import Any

import pandas as pd

# Project root: smart-food-waste/
PROJECT_ROOT = Path(__file__).resolve().parent.parent.parent.parent
DATASETS_ROOT = PROJECT_ROOT / "datasets"

SECTOR_DATASET_SPECS: dict[str, dict[str, Any]] = {
    "canteen": {
        "dataset_name": "College Canteen Dataset",
        "business_type": "canteen",
        "folder": "college_canteen",
        "csv_name": "college_canteen.csv",
        "item_col": "Food_Item",
        "model_file": "canteen_model.joblib",
        "version": "1.0.0",
    },
    "restaurant": {
        "dataset_name": "Restaurant Dataset",
        "business_type": "restaurant",
        "folder": "restaurant",
        "csv_name": "restaurant.csv",
        "item_col": "Food_Item",
        "model_file": "restaurant_model.joblib",
        "version": "1.0.0",
    },
    "hostel": {
        "dataset_name": "Hotel / Hostel Dataset",
        "business_type": "hostel",
        "folder": "hotel",
        "csv_name": "hotel.csv",
        "item_col": "Food_Item",
        "model_file": "hotel_model.joblib",
        "version": "1.1.0",
    },
    "retailer": {
        "dataset_name": "Grocery Retailer Dataset",
        "business_type": "retailer",
        "folder": "grocery",
        "csv_name": "grocery.csv",
        "item_col": "Product_Name",
        "model_file": "retailer_model.joblib",
        "version": "1.0.0",
    },
}


def normalize_sector(sector: str) -> str:
    s = sector.strip().lower()
    if s in ("hotel", "hostel"):
        return "hostel"
    if s in ("college_canteen", "canteen"):
        return "canteen"
    if s in ("grocery", "retailer"):
        return "retailer"
    if s == "restaurant":
        return "restaurant"
    raise ValueError(f"Unsupported business sector: '{sector}'")


def get_csv_path(sector: str) -> Path:
    key = normalize_sector(sector)
    spec = SECTOR_DATASET_SPECS[key]
    return DATASETS_ROOT / spec["folder"] / "data" / spec["csv_name"]


def load_sector_dataframe(sector: str) -> pd.DataFrame:
    """Load and parse the real CSV dataset for a sector."""
    path = get_csv_path(sector)
    if not path.exists():
        raise FileNotFoundError(f"Dataset CSV not found at: {path}")
    df = pd.read_csv(path)
    df["Date"] = pd.to_datetime(df["Date"], errors="coerce")
    return df


def inspect_all_datasets() -> list[dict[str, Any]]:
    """Inspect all four actual CSVs and return validated registry metadata."""
    summaries: list[dict[str, Any]] = []
    for key, spec in SECTOR_DATASET_SPECS.items():
        path = get_csv_path(key)
        if not path.exists():
            summaries.append(
                {
                    "dataset_name": spec["dataset_name"],
                    "business_type": key,
                    "source_file": f"datasets/{spec['folder']}/data/{spec['csv_name']}",
                    "exists": False,
                    "total_records": 0,
                    "total_items": 0,
                    "validation_status": "missing",
                    "dataset_version": spec["version"],
                }
            )
            continue

        df = load_sector_dataframe(key)
        missing = int(df.isna().sum().sum())
        summaries.append(
            {
                "dataset_name": spec["dataset_name"],
                "business_type": key,
                "source_file": f"datasets/{spec['folder']}/data/{spec['csv_name']}",
                "exists": True,
                "total_records": int(len(df)),
                "total_items": int(df[spec["item_col"]].nunique()),
                "columns": list(df.columns),
                "date_min": str(df["Date"].min().date()),
                "date_max": str(df["Date"].max().date()),
                "missing_values": missing,
                "file_size_mb": round(path.stat().st_size / (1024 * 1024), 2),
                "validation_status": "validated" if missing == 0 else "warnings",
                "dataset_version": spec["version"],
            }
        )
    return summaries
