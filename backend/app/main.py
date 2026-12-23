"""FastAPI entry point for Smart Food Waste Management System."""

from contextlib import asynccontextmanager

from fastapi import Depends, FastAPI, Request, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from fastapi.staticfiles import StaticFiles
from sqlalchemy.exc import IntegrityError

from app.database import SessionLocal, check_db_connection, init_db
from app.routes import (
    ai_assistant,
    auth,
    dashboard,
    dataset_routes,
    demand,
    foods,
    history,
    hostel_routes,
    inventory,
    model_routes,
    portals,
    prediction_routes,
    preparation,
    profile,
    reports,
    restaurant_routes,
    retailer_routes,
    sales,
    waste,
)
from app.seed import seed_sample_foods
from app.services.auth_service import UPLOAD_ROOT, get_current_user

OPENAPI_TAGS = [
    {"name": "Health", "description": "Server status and health checks."},
    {"name": "Dashboard", "description": "Dynamic KPIs and chart data computed from SQLite records."},
    {"name": "Foods", "description": "Manage canteen/restaurant menu items."},
    {"name": "Preparation", "description": "Record and manage daily food preparation."},
    {"name": "Sales", "description": "Record daily food sales, customer counts, and amounts."},
    {"name": "Waste", "description": "Track leftover and discarded food plus waste summaries."},
    {"name": "Inventory", "description": "Manage raw ingredient stock and low-stock alerts."},
    {"name": "Historical Data", "description": "Manage historical records manually or via CSV upload."},
    {"name": "Reports", "description": "Daily, weekly, monthly, and inventory reports (JSON/CSV)."},
    {"name": "Demand Prediction", "description": "Historical plate calculator and demand forecast history (ML-ready service)."},
    {"name": "Authentication", "description": "User registration, JWT login, and logout."},
    {"name": "Profile", "description": "Protected user profile, avatar upload, password change, and account management."},
    {"name": "Portals", "description": "Role-isolated endpoints for Canteen, Hostel, Restaurant, and Retailer portals."},
    {"name": "Datasets", "description": "Dataset registry, inspection, and validation across all four sectors."},
    {"name": "ML Models", "description": "Trained Random Forest demand model metadata, evaluation metrics, and retraining."},
    {"name": "ML Predictions", "description": "Real-time single and bulk ML demand forecasts backed by Joblib models."},
    {"name": "Restaurant Portal", "description": "Authenticated restaurant orders, ingredients, kitchen prep, and live analytics."},
    {"name": "Hostel Portal", "description": "Paginated Breakfast, Lunch, and Dinner historical dataset endpoints."},
    {"name": "Retailer Portal", "description": "Grocery Retailer 48-SKU catalog, 326k historical sample data, expiry tracking, and purchasing ML."},
]


@asynccontextmanager
async def lifespan(_app: FastAPI):
    """Automatically create database tables and seed sample foods on startup."""
    init_db()
    with SessionLocal() as db:
        seed_sample_foods(db)
    yield


app = FastAPI(
    title="Smart Food Waste Management System API",
    description=(
        "REST API for managing food preparation, sales, inventory, historical records, "
        "and food waste analytics using SQLite and SQLAlchemy (no ML/AI)."
    ),
    version="0.3.0",
    openapi_tags=OPENAPI_TAGS,
    lifespan=lifespan,
)

# Configure CORS for the local React (Vite) frontend development server.
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173",
        "http://127.0.0.1:5173",
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.exception_handler(IntegrityError)
async def integrity_error_handler(_request: Request, exc: IntegrityError):
    """Convert SQLAlchemy constraint violations into clean HTTP 409 responses."""
    return JSONResponse(
        status_code=status.HTTP_409_CONFLICT,
        content={"detail": "Database constraint violation. Check unique names, foreign keys, and non-negative values."},
    )


@app.exception_handler(ValueError)
async def value_error_handler(_request: Request, exc: ValueError):
    """Convert validation ValueErrors into clean HTTP 400 responses."""
    return JSONResponse(
        status_code=status.HTTP_400_BAD_REQUEST,
        content={"detail": str(exc)},
    )


@app.exception_handler(Exception)
async def unhandled_exception_handler(_request: Request, _exc: Exception):
    """Prevent leaking internal stack traces on unexpected errors."""
    return JSONResponse(
        status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
        content={"detail": "An unexpected server error occurred. Please check server logs."},
    )


# Register modular API routers
protected = [Depends(get_current_user)]
app.mount("/uploads", StaticFiles(directory=str(UPLOAD_ROOT)), name="uploads")
app.include_router(auth.router)
app.include_router(profile.router)
app.include_router(portals.router)
app.include_router(ai_assistant.router)
app.include_router(dashboard.router, dependencies=protected)
app.include_router(foods.router, dependencies=protected)
app.include_router(preparation.router, dependencies=protected)
app.include_router(sales.router, dependencies=protected)
app.include_router(waste.router, dependencies=protected)
app.include_router(inventory.router, dependencies=protected)
app.include_router(history.router, dependencies=protected)
app.include_router(reports.router, dependencies=protected)
app.include_router(demand.router, dependencies=protected)
app.include_router(dataset_routes.router)
app.include_router(model_routes.router)
app.include_router(prediction_routes.router)
app.include_router(restaurant_routes.router)
app.include_router(hostel_routes.router)
app.include_router(retailer_routes.router)


@app.get("/", tags=["Health"])
def read_root():
    """Confirm that the backend server is reachable."""
    return {
        "app": "Smart Food Waste Management System",
        "status": "running",
        "phase": 3,
        "docs": "/docs",
    }


@app.get("/api/health", tags=["Health"])
def health_check():
    """Health check endpoint used to verify backend setup."""
    return {
        "status": "ok",
        "service": "smart-food-waste-backend",
    }


@app.get("/api/health/db", tags=["Health"])
def database_health_check():
    """Execute SELECT 1 against the configured database and report its real dialect & status."""
    status_info = check_db_connection()
    if not status_info["connected"]:
        return JSONResponse(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            content={"status": "error", **status_info},
        )
    return {"status": "ok", **status_info}
