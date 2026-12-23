"""Seed script for inserting sample food items safely (idempotent)."""

from sqlalchemy import select
from sqlalchemy.orm import Session

from app.database import SessionLocal, init_db
from app.models import Food, Organization

SAMPLE_FOODS = [
    {
        "name": "Idli",
        "category": "Breakfast",
        "price": 30.0,
        "description": "Soft steamed rice and lentil cakes served with sambar and chutney.",
        "status": "Available",
    },
    {
        "name": "Dosa",
        "category": "Breakfast",
        "price": 50.0,
        "description": "Crispy fermented rice crepe served with sambar and coconut chutney.",
        "status": "Available",
    },
    {
        "name": "Rice",
        "category": "Lunch",
        "price": 45.0,
        "description": "Steamed white rice served as a staple lunch portion.",
        "status": "Available",
    },
    {
        "name": "Chapati",
        "category": "Dinner",
        "price": 40.0,
        "description": "Whole wheat flatbreads served with vegetable curry.",
        "status": "Available",
    },
    {
        "name": "Poori",
        "category": "Breakfast",
        "price": 45.0,
        "description": "Deep-fried puffed wheat bread served with potato masala.",
        "status": "Available",
    },
    {
        "name": "Meals",
        "category": "Lunch",
        "price": 90.0,
        "description": "Complete South Indian thali with rice, sambar, rasam, curd, and sides.",
        "status": "Available",
    },
    {
        "name": "Biryani",
        "category": "Lunch",
        "price": 120.0,
        "description": "Spiced aromatic basmati rice cooked with vegetables and served with raita.",
        "status": "Available",
    },
    {
        "name": "Curd Rice",
        "category": "Lunch",
        "price": 55.0,
        "description": "Tempered yogurt rice garnished with curry leaves and mustard seeds.",
        "status": "Available",
    },
    {
        "name": "Veg Fried Rice",
        "category": "Dinner",
        "price": 85.0,
        "description": "Stir-fried rice tossed with fresh mixed vegetables and mild soy seasoning.",
        "status": "Available",
    },
]


def seed_sample_foods(db: Session) -> int:
    """Insert missing sample food items into the primary organization (idempotent)."""
    primary_org = db.scalar(select(Organization).order_by(Organization.id.asc()))
    if not primary_org:
        primary_org = Organization(name="Default Canteen", organization_type="canteen", resident_count=0)
        db.add(primary_org)
        db.commit()
        db.refresh(primary_org)

    existing_names = set(
        db.scalars(select(Food.name).where(Food.organization_id == primary_org.id)).all()
    )
    added = 0

    for item in SAMPLE_FOODS:
        if item["name"] not in existing_names:
            db.add(Food(organization_id=primary_org.id, **item))
            added += 1

    if added > 0:
        db.commit()

    return added


if __name__ == "__main__":
    init_db()
    with SessionLocal() as session:
        created = seed_sample_foods(session)
        print(f"Database initialized. Added {created} sample food item(s).")
