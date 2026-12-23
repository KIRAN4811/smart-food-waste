"""Retailer portal APIs connected to grocery.csv (326,310 rows, 48 SKUs) and retailer ML model."""

from __future__ import annotations

import csv
import io
import math
from datetime import date as DateType, timedelta
from typing import Literal

import jwt
import pandas as pd
from fastapi import APIRouter, Depends, HTTPException, Query, Request, status
from fastapi.responses import StreamingResponse
from pydantic import BaseModel, Field
from sqlalchemy import func, select
from sqlalchemy.orm import Session, joinedload

from app.database import get_db
from app.datasets.dataset_loader import load_sector_dataframe
from app.ml.model_manager import get_training_registry, predict_demand_for_item
from app.models import (
    RetailerBatch,
    RetailerPrediction,
    RetailerProduct,
    RetailerStockMovement,
    User,
)
from app.services.auth_service import JWT_ALGORITHM, JWT_SECRET_KEY, require_portal

router = APIRouter(prefix="/api/retailer", tags=["Retailer Portal"])

_GROCERY_DF_CACHE: pd.DataFrame | None = None
_GROCERY_CATALOG_CACHE: list[dict[str, str]] | None = None

SORTABLE_COLS = {
    "Date",
    "Product_ID",
    "Product_Name",
    "Category",
    "Actual_Demand",
    "Quantity_Sold",
    "Closing_Stock",
    "Waste_Quantity",
    "Purchased_Quantity",
    "Lost_Sales",
    "Number_of_Customers",
}


def _get_grocery_df() -> pd.DataFrame:
    global _GROCERY_DF_CACHE
    if _GROCERY_DF_CACHE is None:
        df = load_sector_dataframe("retailer")
        df["Date_Str"] = df["Date"].dt.strftime("%Y-%m-%d")
        df["Month_Str"] = df["Date"].dt.strftime("%Y-%m")
        _GROCERY_DF_CACHE = df
    return _GROCERY_DF_CACHE


def _get_grocery_catalog() -> list[dict[str, str]]:
    """Extract the exact 48 products directly from grocery.csv (zero hardcoding)."""
    global _GROCERY_CATALOG_CACHE
    if _GROCERY_CATALOG_CACHE is None:
        df = _get_grocery_df()
        prods = (
            df[["Product_ID", "Product_Name", "Category", "Unit"]]
            .drop_duplicates()
            .sort_values("Product_ID")
        )
        _GROCERY_CATALOG_CACHE = [
            {
                "product_code": str(r.Product_ID),
                "name": str(r.Product_Name),
                "category": str(r.Category),
                "unit": str(r.Unit),
            }
            for r in prods.itertuples(index=False)
        ]
    return _GROCERY_CATALOG_CACHE


def _get_optional_retailer_user(request: Request, db: Session = Depends(get_db)) -> User | None:
    auth_header = request.headers.get("Authorization", "")
    if not auth_header.startswith("Bearer "):
        return None
    token = auth_header.removeprefix("Bearer ").strip()
    if not token:
        return None
    try:
        payload = jwt.decode(token, JWT_SECRET_KEY, algorithms=[JWT_ALGORITHM])
        user_id = int(payload.get("sub", ""))
    except (jwt.PyJWTError, ValueError, TypeError):
        return None
    user = db.get(User, user_id)
    if user and user.organization_type != "retailer":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail=f"Access denied. Retailer portal requires a retailer account (signed in as '{user.organization_type}').",
        )
    return user


class ProductCreateRequest(BaseModel):
    product_code: str = Field(..., min_length=1, max_length=30)
    name: str = Field(..., min_length=1, max_length=120)
    category: str = Field(..., min_length=1, max_length=80)
    unit: str = Field(..., min_length=1, max_length=30)
    minimum_stock_level: float = Field(default=10.0, ge=0)
    is_active: bool = True


class ProductUpdateRequest(BaseModel):
    name: str | None = Field(default=None, min_length=1, max_length=120)
    category: str | None = Field(default=None, min_length=1, max_length=80)
    unit: str | None = Field(default=None, min_length=1, max_length=30)
    minimum_stock_level: float | None = Field(default=None, ge=0)
    is_active: bool | None = None


class BatchCreateRequest(BaseModel):
    product_id: int = Field(..., gt=0)
    batch_code: str = Field(..., min_length=1, max_length=60)
    quantity: float = Field(..., gt=0)
    received_date: DateType = Field(default_factory=DateType.today)
    expiry_date: DateType
    supplier_name: str | None = Field(default=None, max_length=120)


class MovementRequest(BaseModel):
    movement_type: Literal["received", "sold", "adjustment", "discarded"]
    quantity: float = Field(..., gt=0)
    note: str = Field(default="", max_length=200)


class RetailerBulkPredictionRequest(BaseModel):
    product_names: list[str] = Field(..., min_length=1, max_length=60)
    prediction_date: DateType = Field(default_factory=DateType.today)
    expected_customers: int = Field(default=200, gt=0, le=50000)
    promotion: Literal["Yes", "No"] = "No"
    festival_or_holiday: Literal["Yes", "No"] = "No"
    save: bool = False


@router.get("/model/status", summary="Retailer ML model and verified dataset status")
def get_retailer_model_status(
    _user: User | None = Depends(_get_optional_retailer_user),
):
    df = _get_grocery_df()
    catalog = _get_grocery_catalog()
    reg = next((r for r in get_training_registry() if r["sector"] == "retailer"), None)
    return {
        "dataset_name": "Grocery Retailer Dataset",
        "source_file": "datasets/grocery/data/grocery.csv",
        "total_records": int(len(df)),
        "unique_products": len(catalog),
        "date_min": str(df["Date_Str"].min()),
        "date_max": str(df["Date_Str"].max()),
        "columns": list(df.columns[:17]),
        "model": reg,
    }


@router.get("/sample-data", summary="Server-side filtered, sorted, paginated Grocery Retailer historical records")
def get_retailer_sample_data(
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    store_id: str | None = Query(default=None),
    start_date: str | None = Query(default=None),
    end_date: str | None = Query(default=None),
    sort_by: str = Query(default="Date"),
    sort_dir: Literal["asc", "desc"] = Query(default="desc"),
    page: int = Query(default=1, ge=1),
    page_size: int = Query(default=25, ge=5, le=100),
    format: Literal["json", "csv"] = Query(default="json"),
    _user: User | None = Depends(_get_optional_retailer_user),
):
    df = _get_grocery_df()
    total_records = int(len(df))
    categories = sorted(str(c) for c in df["Category"].dropna().unique().tolist())
    stores = sorted(str(s) for s in df["Store_ID"].dropna().unique().tolist())
    orig_cols = [
        "Store_ID", "Date", "Day", "Product_ID", "Product_Name", "Category", "Unit",
        "Number_of_Customers", "Promotion", "Festival_or_Holiday", "Opening_Stock",
        "Purchased_Quantity", "Actual_Demand", "Quantity_Sold", "Lost_Sales",
        "Closing_Stock", "Waste_Quantity",
    ]

    filtered = df
    if search and search.strip():
        needle = search.strip().lower()
        filtered = filtered[
            filtered["Product_Name"].str.lower().str.contains(needle, na=False, regex=False)
            | filtered["Product_ID"].str.lower().str.contains(needle, na=False, regex=False)
        ]
    if category and category.strip():
        filtered = filtered[filtered["Category"] == category.strip()]
    if store_id and store_id.strip():
        filtered = filtered[filtered["Store_ID"] == store_id.strip()]
    if start_date and start_date.strip():
        filtered = filtered[filtered["Date_Str"] >= start_date.strip()]
    if end_date and end_date.strip():
        filtered = filtered[filtered["Date_Str"] <= end_date.strip()]

    filtered_count = int(len(filtered))
    sort_col = sort_by if sort_by in SORTABLE_COLS else "Date"
    ascending = sort_dir == "asc"

    if format == "csv":
        export_df = filtered.sort_values(by=sort_col, ascending=ascending).head(5000).copy()
        export_df["Date"] = export_df["Date_Str"]
        buf = io.StringIO()
        export_df[orig_cols].to_csv(buf, index=False)
        buf.seek(0)
        return StreamingResponse(
            iter([buf.getvalue()]),
            media_type="text/csv",
            headers={"Content-Disposition": "attachment; filename=retailer_sample_data.csv"},
        )

    if filtered_count > 0:
        sorted_df = filtered.sort_values(by=[sort_col, "Product_ID"], ascending=[ascending, True], kind="mergesort")
        total_pages = max(1, math.ceil(filtered_count / page_size))
        safe_page = min(page, total_pages)
        start = (safe_page - 1) * page_size
        page_df = sorted_df.iloc[start : start + page_size]
        records = [
            {
                "Store_ID": str(r.Store_ID),
                "Date": str(r.Date_Str),
                "Day": str(r.Day),
                "Product_ID": str(r.Product_ID),
                "Product_Name": str(r.Product_Name),
                "Category": str(r.Category),
                "Unit": str(r.Unit),
                "Number_of_Customers": int(r.Number_of_Customers),
                "Promotion": str(r.Promotion),
                "Festival_or_Holiday": str(r.Festival_or_Holiday),
                "Opening_Stock": round(float(r.Opening_Stock), 2),
                "Purchased_Quantity": round(float(r.Purchased_Quantity), 2),
                "Actual_Demand": round(float(r.Actual_Demand), 2),
                "Quantity_Sold": round(float(r.Quantity_Sold), 2),
                "Lost_Sales": round(float(r.Lost_Sales), 2),
                "Closing_Stock": round(float(r.Closing_Stock), 2),
                "Waste_Quantity": round(float(r.Waste_Quantity), 2),
            }
            for r in page_df.itertuples(index=False)
        ]
    else:
        total_pages = 0
        safe_page = 1
        records = []

    return {
        "dataset_name": "Grocery Retailer Dataset",
        "source": "datasets/grocery/data/grocery.csv",
        "total_records": total_records,
        "filtered_records": filtered_count,
        "unique_products": len(_get_grocery_catalog()),
        "columns": orig_cols,
        "categories": categories,
        "stores": stores,
        "date_min": str(df["Date_Str"].min()),
        "date_max": str(df["Date_Str"].max()),
        "page": safe_page,
        "page_size": page_size,
        "total_pages": total_pages,
        "records": records,
    }


@router.get("/products", summary="List retailer products (from DB when authenticated, else verified 48 CSV SKUs)")
def list_retailer_products(
    search: str | None = Query(default=None),
    category: str | None = Query(default=None),
    current_user: User | None = Depends(_get_optional_retailer_user),
    db: Session = Depends(get_db),
):
    df = _get_grocery_df()
    hist_demand = df.groupby("Product_Name")["Actual_Demand"].mean().round(2).to_dict()

    if current_user is not None:
        rows = db.scalars(
            select(RetailerProduct)
            .where(RetailerProduct.organization_id == current_user.organization_id)
            .order_by(RetailerProduct.product_code.asc())
        ).all()
        items = [
            {
                "id": p.id,
                "product_code": p.product_code,
                "name": p.name,
                "category": p.category,
                "unit": p.unit,
                "minimum_stock_level": p.minimum_stock_level,
                "is_active": p.is_active,
                "avg_historical_demand": float(hist_demand.get(p.name, 0.0)),
                "source": "database",
            }
            for p in rows
        ]
    else:
        items = [
            {
                "id": idx + 1,
                "product_code": c["product_code"],
                "name": c["name"],
                "category": c["category"],
                "unit": c["unit"],
                "minimum_stock_level": 10.0,
                "is_active": True,
                "avg_historical_demand": float(hist_demand.get(c["name"], 0.0)),
                "source": "dataset",
            }
            for idx, c in enumerate(_get_grocery_catalog())
        ]

    if search and search.strip():
        n = search.strip().lower()
        items = [i for i in items if n in i["name"].lower() or n in i["product_code"].lower()]
    if category and category.strip():
        items = [i for i in items if i["category"] == category.strip()]
    return {"total": len(items), "products": items}


@router.post("/products/seed-dataset", summary="Idempotently seed all 48 exact Grocery Retailer products into DB")
def seed_retailer_products(
    current_user: User = Depends(require_portal("retailer")),
    db: Session = Depends(get_db),
):
    org_id = current_user.organization_id
    existing_codes = {
        c for c in db.scalars(select(RetailerProduct.product_code).where(RetailerProduct.organization_id == org_id)).all()
    }
    added = 0
    for item in _get_grocery_catalog():
        if item["product_code"] not in existing_codes:
            db.add(
                RetailerProduct(
                    organization_id=org_id,
                    product_code=item["product_code"],
                    name=item["name"],
                    category=item["category"],
                    unit=item["unit"],
                    minimum_stock_level=10.0,
                    is_active=True,
                )
            )
            added += 1
    if added:
        db.commit()
    total = db.scalar(select(func.count(RetailerProduct.id)).where(RetailerProduct.organization_id == org_id)) or 0
    return {"added_count": added, "total_products": int(total)}


@router.post("/products", status_code=status.HTTP_201_CREATED, summary="Create a new retailer product")
def create_retailer_product(
    payload: ProductCreateRequest,
    current_user: User = Depends(require_portal("retailer")),
    db: Session = Depends(get_db),
):
    p = RetailerProduct(
        organization_id=current_user.organization_id,
        product_code=payload.product_code.strip().upper(),
        name=payload.name.strip(),
        category=payload.category.strip(),
        unit=payload.unit.strip(),
        minimum_stock_level=round(payload.minimum_stock_level, 2),
        is_active=payload.is_active,
    )
    db.add(p)
    db.commit()
    db.refresh(p)
    return {
        "id": p.id,
        "product_code": p.product_code,
        "name": p.name,
        "category": p.category,
        "unit": p.unit,
        "minimum_stock_level": p.minimum_stock_level,
        "is_active": p.is_active,
    }


@router.put("/products/{product_id}", summary="Update or activate/deactivate a retailer product")
def update_retailer_product(
    product_id: int,
    payload: ProductUpdateRequest,
    current_user: User = Depends(require_portal("retailer")),
    db: Session = Depends(get_db),
):
    p = db.get(RetailerProduct, product_id)
    if not p or p.organization_id != current_user.organization_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    if payload.name is not None:
        p.name = payload.name.strip()
    if payload.category is not None:
        p.category = payload.category.strip()
    if payload.unit is not None:
        p.unit = payload.unit.strip()
    if payload.minimum_stock_level is not None:
        p.minimum_stock_level = round(payload.minimum_stock_level, 2)
    if payload.is_active is not None:
        p.is_active = payload.is_active
    db.commit()
    db.refresh(p)
    return {
        "id": p.id,
        "product_code": p.product_code,
        "name": p.name,
        "category": p.category,
        "unit": p.unit,
        "minimum_stock_level": p.minimum_stock_level,
        "is_active": p.is_active,
    }


@router.get("/inventory", summary="Live product-level inventory totals separated from ML demand")
def get_retailer_inventory(
    current_user: User = Depends(require_portal("retailer")),
    db: Session = Depends(get_db),
):
    org_id = current_user.organization_id
    today = DateType.today()
    products = db.scalars(
        select(RetailerProduct)
        .options(joinedload(RetailerProduct.batches))
        .where(RetailerProduct.organization_id == org_id)
        .order_by(RetailerProduct.product_code.asc())
    ).unique().all()

    out = []
    for p in products:
        usable_qty = sum(b.quantity for b in p.batches if b.expiry_date >= today)
        expired_qty = sum(b.quantity for b in p.batches if b.expiry_date < today)
        if usable_qty <= 0:
            st = "Out of Stock"
        elif usable_qty <= p.minimum_stock_level:
            st = "Low Stock"
        else:
            st = "In Stock"
        out.append({
            "id": p.id,
            "product_code": p.product_code,
            "name": p.name,
            "category": p.category,
            "unit": p.unit,
            "usable_stock": round(usable_qty, 2),
            "expired_stock": round(expired_qty, 2),
            "minimum_stock_level": p.minimum_stock_level,
            "stock_status": st,
            "batch_count": len(p.batches),
        })
    return out


@router.get("/batches", summary="List retailer product batches")
def list_retailer_batches(
    current_user: User = Depends(require_portal("retailer")),
    db: Session = Depends(get_db),
):
    today = DateType.today()
    rows = db.scalars(
        select(RetailerBatch)
        .options(joinedload(RetailerBatch.product))
        .where(RetailerBatch.organization_id == current_user.organization_id)
        .order_by(RetailerBatch.expiry_date.asc())
    ).all()
    return [
        {
            "id": b.id,
            "product_id": b.product_id,
            "product_code": b.product.product_code if b.product else "",
            "product_name": b.product.name if b.product else "",
            "unit": b.product.unit if b.product else "",
            "batch_code": b.batch_code,
            "quantity": round(b.quantity, 2),
            "received_date": str(b.received_date),
            "expiry_date": str(b.expiry_date),
            "days_left": (b.expiry_date - today).days,
            "supplier_name": b.supplier_name,
            "safety_status": (
                "Expired — Do NOT Sell or Redistribute"
                if b.expiry_date < today
                else "Near Expiry — Inspect & Prioritize Markdown"
                if (b.expiry_date - today).days <= 5
                else "Safe"
            ),
        }
        for b in rows
    ]


@router.post("/batches", status_code=status.HTTP_201_CREATED, summary="Record a received product batch")
def create_retailer_batch(
    payload: BatchCreateRequest,
    current_user: User = Depends(require_portal("retailer")),
    db: Session = Depends(get_db),
):
    p = db.get(RetailerProduct, payload.product_id)
    if not p or p.organization_id != current_user.organization_id:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Product not found.")
    batch = RetailerBatch(
        organization_id=current_user.organization_id,
        product_id=p.id,
        batch_code=payload.batch_code.strip(),
        quantity=round(payload.quantity, 2),
        received_date=payload.received_date,
        expiry_date=payload.expiry_date,
        supplier_name=(payload.supplier_name or "").strip() or None,
    )
    db.add(batch)
    db.add(
        RetailerStockMovement(
            organization_id=current_user.organization_id,
            product_id=p.id,
            movement_type="received",
            quantity=round(payload.quantity, 2),
            note=f"Batch {batch.batch_code}",
        )
    )
    db.commit()
    db.refresh(batch)
    return {"id": batch.id, "batch_code": batch.batch_code, "product_name": p.name, "quantity": batch.quantity}


@router.get("/expiry", summary="Near-expiry and expired batch safety alerts")
def get_retailer_expiry_alerts(
    days_ahead: int = Query(default=7, ge=1, le=90),
    current_user: User = Depends(require_portal("retailer")),
    db: Session = Depends(get_db),
):
    today = DateType.today()
    cutoff = today + timedelta(days=days_ahead)
    rows = db.scalars(
        select(RetailerBatch)
        .options(joinedload(RetailerBatch.product))
        .where(
            RetailerBatch.organization_id == current_user.organization_id,
            RetailerBatch.expiry_date <= cutoff,
            RetailerBatch.quantity > 0,
        )
        .order_by(RetailerBatch.expiry_date.asc())
    ).all()
    return [
        {
            "id": b.id,
            "product_code": b.product.product_code if b.product else "",
            "item_name": b.product.name if b.product else "",
            "batch_code": b.batch_code,
            "quantity": round(b.quantity, 2),
            "unit": b.product.unit if b.product else "",
            "supplier_name": b.supplier_name,
            "expiry_date": str(b.expiry_date),
            "days_left": (b.expiry_date - today).days,
            "stock_status": "Expired" if b.expiry_date < today else "Near Expiry",
            "action": (
                "Remove & Discard — Unsafe to Sell/Redistribute"
                if b.expiry_date < today
                else "Discount / Move First"
                if (b.expiry_date - today).days <= 3
                else "Monitor Closely"
            ),
        }
        for b in rows
    ]


@router.post("/predictions/bulk", summary="Generate ML grocery purchasing recommendations with AI Buffer (%)")
def predict_retailer_bulk(
    payload: RetailerBulkPredictionRequest,
    current_user: User | None = Depends(_get_optional_retailer_user),
    db: Session = Depends(get_db),
):
    catalog_map = {c["name"].lower(): c for c in _get_grocery_catalog()}
    seen: set[str] = set()
    results = []
    saved_count = 0
    model_version = None

    for raw in payload.product_names:
        cleaned = raw.strip()
        if not cleaned or cleaned.lower() in seen:
            continue
        seen.add(cleaned.lower())

        pred = predict_demand_for_item(
            sector="retailer",
            item_name=cleaned,
            prediction_date=payload.prediction_date,
            expected_people=payload.expected_customers,
            promotion=payload.promotion,
            festival_or_holiday=payload.festival_or_holiday,
        )
        model_version = model_version or pred.get("model_version")
        meta = catalog_map.get(pred["item_name"].strip().lower())
        product_code = meta["product_code"] if meta else None
        unit = meta["unit"] if meta else pred.get("unit", "units")

        if (
            payload.save
            and current_user is not None
            and not pred["insufficient_data"]
            and pred["predicted_demand"] is not None
            and pred["ai_buffer_percentage"] is not None
        ):
            db.add(
                RetailerPrediction(
                    organization_id=current_user.organization_id,
                    product_code=product_code,
                    product_name=pred["item_name"],
                    unit=unit,
                    prediction_date=payload.prediction_date,
                    expected_customers=payload.expected_customers,
                    predicted_demand=int(pred["predicted_demand"]),
                    ai_buffer_percentage=float(pred["ai_buffer_percentage"]),
                    buffer_quantity=float(pred["buffer_quantity"]),
                    recommended_purchase=int(pred["recommended_preparation_quantity"]),
                    model_version=pred.get("model_version"),
                )
            )
            saved_count += 1

        results.append({
            "product_code": product_code,
            "product_name": pred["item_name"],
            "unit": unit,
            "predicted_demand": pred["predicted_demand"],
            "ai_buffer_percentage": pred["ai_buffer_percentage"],
            "buffer_quantity": pred["buffer_quantity"],
            "recommended_purchase": pred["recommended_preparation_quantity"],
            "buffer_basis": pred.get("buffer_basis"),
            "buffer_method": pred.get("buffer_method"),
            "insufficient_data": pred["insufficient_data"],
            "status": pred["status"],
            "warning": pred.get("message"),
        })

    if saved_count > 0:
        db.commit()

    return {
        "sector": "retailer",
        "prediction_date": str(payload.prediction_date),
        "expected_customers": payload.expected_customers,
        "model_version": model_version,
        "saved_count": saved_count,
        "results": results,
    }


@router.get("/predictions", summary="List saved retailer purchasing predictions")
def list_retailer_predictions(
    current_user: User = Depends(require_portal("retailer")),
    db: Session = Depends(get_db),
):
    rows = db.scalars(
        select(RetailerPrediction)
        .where(RetailerPrediction.organization_id == current_user.organization_id)
        .order_by(RetailerPrediction.id.desc())
        .limit(100)
    ).all()
    return [
        {
            "id": r.id,
            "product_code": r.product_code,
            "product_name": r.product_name,
            "unit": r.unit,
            "prediction_date": str(r.prediction_date),
            "expected_customers": r.expected_customers,
            "predicted_demand": r.predicted_demand,
            "ai_buffer_percentage": r.ai_buffer_percentage,
            "buffer_quantity": r.buffer_quantity,
            "recommended_purchase": r.recommended_purchase,
            "model_version": r.model_version,
            "created_at": r.created_at.isoformat() if r.created_at else None,
        }
        for r in rows
    ]


@router.get("/analytics", summary="Actual Grocery Retailer historical dataset analytics")
def get_retailer_analytics(
    _user: User | None = Depends(_get_optional_retailer_user),
):
    df = _get_grocery_df()
    by_cat = (
        df.groupby("Category", as_index=False)[["Actual_Demand", "Quantity_Sold", "Waste_Quantity"]]
        .sum()
        .round(1)
        .to_dict(orient="records")
    )
    monthly = (
        df.groupby("Month_Str", as_index=False)[["Actual_Demand", "Quantity_Sold", "Waste_Quantity"]]
        .sum()
        .round(1)
        .sort_values("Month_Str")
        .tail(12)
        .to_dict(orient="records")
    )
    prod_totals = (
        df.groupby(["Product_ID", "Product_Name", "Unit"], as_index=False)[["Quantity_Sold", "Waste_Quantity", "Actual_Demand"]]
        .sum()
        .round(1)
    )
    top_sold = prod_totals.sort_values("Quantity_Sold", ascending=False).head(8).to_dict(orient="records")
    slow_movers = prod_totals.sort_values("Quantity_Sold", ascending=True).head(6).to_dict(orient="records")

    return {
        "total_records": int(len(df)),
        "unique_products": len(_get_grocery_catalog()),
        "total_demand": round(float(df["Actual_Demand"].sum()), 1),
        "total_sold": round(float(df["Quantity_Sold"].sum()), 1),
        "total_waste": round(float(df["Waste_Quantity"].sum()), 1),
        "by_category": by_cat,
        "monthly_trends": monthly,
        "top_products": top_sold,
        "slow_moving_products": slow_movers,
    }


@router.get("/dashboard", summary="Retailer portal dashboard KPIs from real dataset + DB")
def get_retailer_dashboard(
    current_user: User | None = Depends(_get_optional_retailer_user),
    db: Session = Depends(get_db),
):
    analytics = get_retailer_analytics(None)
    today = DateType.today()
    cutoff = today + timedelta(days=7)

    if current_user is not None:
        org_id = current_user.organization_id
        prod_count = db.scalar(select(func.count(RetailerProduct.id)).where(RetailerProduct.organization_id == org_id)) or 0
        batches = db.scalars(
            select(RetailerBatch)
            .options(joinedload(RetailerBatch.product))
            .where(RetailerBatch.organization_id == org_id)
        ).all()
        stock_avail = round(sum(b.quantity for b in batches if b.expiry_date >= today), 2)
        expiring = sum(1 for b in batches if today <= b.expiry_date <= cutoff and b.quantity > 0)
        expired = sum(1 for b in batches if b.expiry_date < today and b.quantity > 0)
        low_stock = 0
        alerts = [
            {
                "id": b.id,
                "item_name": b.product.name if b.product else "",
                "quantity": b.quantity,
                "unit": b.product.unit if b.product else "",
                "expiry_date": str(b.expiry_date),
                "days_left": (b.expiry_date - today).days,
                "stock_status": "Expired" if b.expiry_date < today else "Near Expiry",
                "action": "Remove & Discard — Unsafe" if b.expiry_date < today else "Discount / Move First",
            }
            for b in sorted(batches, key=lambda x: x.expiry_date)
            if b.expiry_date <= cutoff and b.quantity > 0
        ][:6]
        saved_preds = db.scalar(select(func.count(RetailerPrediction.id)).where(RetailerPrediction.organization_id == org_id)) or 0
    else:
        prod_count = analytics["unique_products"]
        stock_avail = 0.0
        expiring = 0
        expired = 0
        low_stock = 0
        alerts = []
        saved_preds = 0

    return {
        "portal": "retailer",
        "authenticated": current_user is not None,
        "dataset_records": analytics["total_records"],
        "dataset_products": analytics["unique_products"],
        "total_products": int(prod_count) if prod_count > 0 else analytics["unique_products"],
        "total_stock_available": stock_avail,
        "expiring_products": expiring,
        "expired_products": expired,
        "low_stock_products": low_stock,
        "total_historical_sold": analytics["total_sold"],
        "total_historical_waste": analytics["total_waste"],
        "saved_predictions": int(saved_preds),
        "monthly_trends": analytics["monthly_trends"],
        "by_category": analytics["by_category"],
        "top_products": analytics["top_products"],
        "slow_moving_products": analytics["slow_moving_products"],
        "expiry_alerts": alerts,
    }
