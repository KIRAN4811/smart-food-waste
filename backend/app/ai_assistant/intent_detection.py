"""Rule-based intent detection with strict cross-portal access guards."""

from dataclasses import dataclass

PORTAL_KEYWORDS: dict[str, tuple[str, ...]] = {
    "hostel": ("hostel", "warden", "resident", "student attendance", "boys block", "girls block", "mess attendance"),
    "restaurant": ("restaurant", "dine-in", "dine in", "takeaway", "table order", "bistro", "waiter"),
    "retailer": ("retailer", "grocery", "supermarket", "retail store", "shelf sku", "product batch"),
    "canteen": ("canteen", "cafeteria"),
}


@dataclass(frozen=True)
class DetectedIntent:
    name: str
    denied_portal: str | None = None


def detect_intent(message: str, current_portal: str) -> DetectedIntent:
    """Classify user question into a predefined approved query intent.

    Never allows a user to request another portal's business records.
    """
    q = message.strip().lower()

    for other_portal, keywords in PORTAL_KEYWORDS.items():
        if other_portal == current_portal:
            continue
        if any(kw in q for kw in keywords):
            return DetectedIntent(name="cross_portal_denied", denied_portal=other_portal)

    if any(w in q for w in ("expir", "shelf life", "about to expire", "near expiry")):
        return DetectedIntent(name="expiry_near")
    if any(w in q for w in ("slow-moving", "slow moving", "least sold", "lowest sales")):
        return DetectedIntent(name="slow_moving")
    if any(w in q for w in ("unsold", "remaining stock", "leftover stock")):
        return DetectedIntent(name="unsold_high")

    if any(w in q for w in ("low stock", "running low", "out of stock", "shortage", "reorder")):
        return DetectedIntent(name="inventory_low")
    if any(w in q for w in ("inventory", "stock", "raw material", "ingredient", "pantry")):
        return DetectedIntent(name="inventory_current")

    if any(w in q for w in ("reduce waste", "how can i reduce", "minimize waste", "cut waste", "tips")):
        return DetectedIntent(name="reduce_waste")
    if any(w in q for w in ("most waste", "highest waste", "wasted the most", "top waste", "worst waste")):
        return DetectedIntent(name="waste_top")
    if any(w in q for w in ("which meal", "meal produces", "breakfast", "lunch", "dinner")) and "waste" in q:
        return DetectedIntent(name="waste_by_meal")
    if any(w in q for w in ("waste", "wasted", "discarded", "leftover", "spoiled")):
        if "month" in q:
            return DetectedIntent(name="waste_month")
        return DetectedIntent(name="waste_week")

    if "compare" in q and any(w in q for w in ("yesterday", "sales", "today")):
        return DetectedIntent(name="sales_compare")
    if "compare" in q and any(w in q for w in ("breakfast", "lunch", "dinner")):
        return DetectedIntent(name="meal_compare")

    if any(w in q for w in ("attended", "attendance", "residents", "students")):
        return DetectedIntent(name="meal_attendance")
    if any(w in q for w in ("weekly food consumption", "weekly consumption", "consumption")):
        return DetectedIntent(name="weekly_consumption")
    if any(w in q for w in ("breakfast", "lunch", "dinner")) and any(w in q for w in ("demand", "expected", "count")):
        return DetectedIntent(name="meal_compare")

    if any(w in q for w in ("prepare tomorrow", "should we prepare", "should i purchase", "purchase for tomorrow", "recommendation")):
        return DetectedIntent(name="prepare_recommendation")
    if any(w in q for w in ("predict", "forecast", "tomorrow's demand", "tomorrows demand", "expected demand")):
        return DetectedIntent(name="demand_tomorrow")

    if any(w in q for w in ("highest sales", "sells the most", "best-selling", "best selling", "top selling", "popular")):
        return DetectedIntent(name="top_selling")
    if any(w in q for w in ("revenue", "income", "earning")):
        return DetectedIntent(name="revenue_today")
    if any(w in q for w in ("order", "orders")):
        return DetectedIntent(name="orders_today")
    if any(w in q for w in ("sold today", "today's sales", "todays sales", "meals sold", "sales")):
        return DetectedIntent(name="sales_today")

    return DetectedIntent(name="overview")
