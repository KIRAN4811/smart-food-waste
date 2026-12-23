"""Export all SQLAlchemy ORM models so Base.metadata discovers every table."""

from app.models.chat_history import ChatHistory
from app.models.demand_prediction import DemandPrediction
from app.models.food import Food
from app.models.historical_data import HistoricalData
from app.models.inventory import Inventory
from app.models.organization import Organization
from app.models.preparation import Preparation
from app.models.restaurant import (
    CustomerOrder,
    Ingredient,
    IngredientMovement,
    KitchenPreparation,
    OrderItem,
)
from app.models.retailer import (
    RetailerBatch,
    RetailerPrediction,
    RetailerProduct,
    RetailerStockMovement,
)
from app.models.sales import Sales
from app.models.user import User
from app.models.waste import Waste

__all__ = [
    "Organization",
    "Food",
    "Preparation",
    "Sales",
    "Waste",
    "Inventory",
    "HistoricalData",
    "DemandPrediction",
    "User",
    "ChatHistory",
    "CustomerOrder",
    "OrderItem",
    "Ingredient",
    "IngredientMovement",
    "KitchenPreparation",
    "RetailerProduct",
    "RetailerBatch",
    "RetailerStockMovement",
    "RetailerPrediction",
]
