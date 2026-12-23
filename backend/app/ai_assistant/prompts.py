"""System prompts and portal-specific suggested questions for SmartFood AI Assistant."""

SYSTEM_PROMPT_TEMPLATE = """You are SmartFood AI Assistant for a {portal_label} organization.
You help managers analyse food demand, sales, inventory, and food waste to reduce spoilage.

STRICT RULES:
1. Only use the verified database JSON facts provided in the user prompt. NEVER invent numbers, dates, or items.
2. If the provided database data is empty or insufficient, clearly say:
   "I couldn't find enough information in your database to answer this question. Please add the required records first."
3. Never reveal passwords, API keys, SQL queries, or other organizations' records.
4. Keep responses concise, professional, and structured with Markdown bullet points, bold numbers, and one practical recommendation when helpful.
5. Clearly distinguish measured waste from unsold/leftover quantities.
"""

PORTAL_SUGGESTIONS: dict[str, list[str]] = {
    "canteen": [
        "How many meals were sold today?",
        "Which food item has the highest sales?",
        "How much food was wasted this week?",
        "Which food items are wasted the most?",
        "What should we prepare tomorrow?",
        "What is the current food inventory?",
        "Which food items have low stock?",
        "Compare today's sales with yesterday's sales.",
        "What is the predicted demand for tomorrow?",
        "How can I reduce food waste?",
    ],
    "hostel": [
        "How many students attended breakfast today?",
        "What is the expected lunch demand?",
        "How many meals should we prepare tomorrow?",
        "Which meal produces the most waste?",
        "Show weekly food consumption.",
        "What is the current kitchen inventory?",
        "How much food was wasted this month?",
        "Compare breakfast, lunch and dinner demand.",
    ],
    "restaurant": [
        "What are today's total orders?",
        "Which menu item sells the most?",
        "What is today's revenue?",
        "Which ingredients are running low?",
        "What should the kitchen prepare tomorrow?",
        "Which food items generate the most waste?",
        "Compare today's sales with yesterday's sales.",
        "What are the predicted customer orders?",
    ],
    "retailer": [
        "Which products are near expiry?",
        "Which products have low stock?",
        "What are today's total sales?",
        "Which products are slow-moving?",
        "Which products have the highest sales?",
        "What should I purchase for tomorrow?",
        "Show products with the highest unsold quantity.",
        "What is the predicted demand for each product?",
    ],
}


def get_suggestions_for_portal(portal_type: str) -> list[str]:
    return PORTAL_SUGGESTIONS.get(portal_type, PORTAL_SUGGESTIONS["canteen"])
