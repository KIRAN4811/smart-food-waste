"""Groq LLM natural-language response generator with honest unavailable handling."""

import json
import os
import urllib.error
import urllib.request
from typing import Any

from app.ai_assistant.prompts import SYSTEM_PROMPT_TEMPLATE

GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
DEFAULT_GROQ_MODEL = "llama-3.1-8b-instant"


def get_groq_config() -> tuple[str, str]:
    api_key = os.getenv("GROQ_API_KEY", "").strip()
    model = os.getenv("GROQ_MODEL", DEFAULT_GROQ_MODEL).strip() or DEFAULT_GROQ_MODEL
    return api_key, model


def _format_structured_fallback(intent: str, portal_type: str, data: dict[str, Any], llm_reason: str) -> str:
    """Format real verified database data cleanly when Groq is unconfigured/unavailable."""
    portal_title = portal_type.capitalize()

    if data.get("latest_recorded_date"):
        body = (
            f"No sales were recorded today ({data['requested_date']}). "
            f"Most recent recorded day in your **{portal_title}** database is **{data['latest_recorded_date']}**:\n\n"
            f"- Quantity sold: **{data['latest_quantity_sold']}**\n"
            f"- Customers: **{data['latest_customers']}**\n"
            f"- Revenue: **₹{data['latest_revenue']:,.2f}**\n"
            f"- Order records: **{data['latest_orders']}**"
        )
    elif intent in ("sales_today", "orders_today", "revenue_today"):
        body = (
            f"Here are today's (**{data['date']}**) {portal_title} sales from your database:\n\n"
            f"- Quantity sold: **{data['quantity_sold']}**\n"
            f"- Customers: **{data['customers']}**\n"
            f"- Revenue: **₹{data['revenue']:,.2f}**\n"
            f"- Order records: **{data['order_records']}**"
        )
    elif intent == "sales_compare":
        pct = f" ({data['pct_change']:+.1f}%)" if data.get("pct_change") is not None else ""
        body = (
            f"**Sales Comparison ({data['yesterday_date']} vs {data['today_date']}):**\n\n"
            f"- Today: **{data['today_qty']}** units (**₹{data['today_revenue']:,.2f}**)\n"
            f"- Yesterday: **{data['yesterday_qty']}** units (**₹{data['yesterday_revenue']:,.2f}**)\n"
            f"- Difference: **{data['qty_change']:+.2f}** units{pct}"
        )
    elif intent in ("top_selling", "slow_moving"):
        heading = "Highest-Selling Items" if data.get("ranking") == "highest" else "Slowest-Moving Items"
        lines = [
            f"{i}. **{item['name']}** — {item['quantity_sold']} sold (₹{item['revenue']:,.2f})"
            for i, item in enumerate(data.get("items", []), start=1)
        ]
        body = f"**{heading} ({portal_title} Database):**\n\n" + "\n".join(lines)
    elif intent in ("waste_week", "waste_month"):
        pct_line = (
            f"- Waste Percentage: **{data['waste_percentage']}%** (discarded ÷ prepared)\n"
            if data.get("waste_percentage") is not None
            else ""
        )
        body = (
            f"**Food Waste Summary ({data['period']}: {data['start_date']} to {data['end_date']}):**\n\n"
            f"- Measured Discarded: **{data['discarded_quantity']}**\n"
            f"- Leftover (separate from discarded): **{data['leftover_quantity']}**\n"
            f"- Total Prepared: **{data['prepared_quantity']}**\n"
            f"{pct_line}"
            f"- Waste Records: **{data['records_count']}**"
        )
    elif intent in ("waste_top", "reduce_waste", "unsold_high"):
        lines = [
            f"{i}. **{item['name']}** — {item['discarded']} discarded / {item['leftover']} leftover"
            for i, item in enumerate(data.get("items", []), start=1)
        ]
        body = (
            f"**Top Waste / Leftover Items ({portal_title} Database):**\n\n"
            + "\n".join(lines)
            + "\n\n**Recommendation:** Review batch preparation sizes for the top items and compare them against daily sales."
        )
    elif intent == "inventory_low":
        items = data.get("low_stock_items", [])
        if not items:
            body = data.get("message", "All tracked inventory items are currently In Stock.")
        else:
            lines = [
                f"- **{i['item_name']}** — {i['quantity']} {i['unit']} (**{i['status']}**, Exp: {i['expiry_date']})"
                for i in items
            ]
            body = "**Low Stock / Attention Needed:**\n\n" + "\n".join(lines)
    elif intent == "expiry_near":
        items = data.get("expiring_items", [])
        if not items:
            body = f"No inventory items expire on or before **{data.get('cutoff_date')}**."
        else:
            lines = [
                f"- **{i['item_name']}** — {i['quantity']} {i['unit']} (Exp: {i['expiry_date']}, {i['days_left']} days left)"
                for i in items
            ]
            body = f"**Items Expiring by {data['cutoff_date']}:**\n\n" + "\n".join(lines)
    elif intent == "inventory_current":
        lines = [
            f"- **{i['item_name']}** — {i['quantity']} {i['unit']} ({i['status']}, Exp: {i['expiry_date']})"
            for i in data.get("items", [])
        ]
        body = f"**Current Inventory ({data['total_items']} items shown):**\n\n" + "\n".join(lines)
    elif intent in ("demand_tomorrow", "prepare_recommendation"):
        if data.get("source_type") == "saved_predictions":
            lines = [
                f"- **{p['food_item']}** ({p['meal_type']}, {p['date']}): **{p['recommended_plates']} plates** for {p['expected_people']} people ({p['method']})"
                for p in data.get("predictions", [])
            ]
            body = "**Saved Demand Predictions:**\n\n" + "\n".join(lines)
        else:
            lines = [
                f"- **{r['food_item']}**: avg **{r['avg_daily_sold']}/day** → prepare ~**{r['recommended_quantity']}**"
                for r in data.get("recommendations", [])
            ]
            body = f"**Preparation Guide (30-Day Historical Average):**\n\n" + "\n".join(lines)
    elif intent in ("waste_by_meal", "meal_compare", "weekly_consumption"):
        lines = [f"- **{m['meal_type']}**: {m['prepared']} prepared" for m in data.get("meals", [])]
        body = f"**Meal Breakdown ({data['period']}):**\n\n" + "\n".join(lines)
    elif intent == "meal_attendance":
        body = (
            f"**Hostel Summary ({data['date']}):**\n\n"
            f"- Registered Residents: **{data['registered_residents']}**\n"
            f"- Meals Prepared Today: **{data['todays_meals_prepared']}**"
        )
    else:
        body = (
            f"**{portal_title} Database Snapshot:**\n\n"
            f"- Total Prepared: **{data.get('total_prepared', 0)}**\n"
            f"- Total Sold: **{data.get('total_sold', 0)}** (Revenue: **₹{data.get('total_revenue', 0):,.2f}**)\n"
            f"- Measured Discarded: **{data.get('total_discarded', 0)}** (**{data.get('waste_percentage', 0)}%** waste rate)\n"
            f"- Low Stock Alerts: **{data.get('low_stock_count', 0)}**"
        )

    return f"{body}\n\n> *Note: {llm_reason}*"


def generate_answer(
    question: str,
    portal_type: str,
    intent: str,
    data: dict[str, Any],
) -> tuple[str, bool, str]:
    """Generate a natural-language answer via Groq API using ONLY verified DB data.

    Returns: (answer_text, llm_used, llm_status)
    """
    api_key, model = get_groq_config()
    if not api_key:
        reason = "Groq API key (`GROQ_API_KEY`) is not configured yet, so this answer was generated directly from your verified database records."
        return _format_structured_fallback(intent, portal_type, data, reason), False, "unconfigured"

    system_prompt = SYSTEM_PROMPT_TEMPLATE.format(portal_label=portal_type.capitalize())
    user_payload = (
        f"Portal: {portal_type}\n"
        f"User question: {question}\n"
        f"Verified database results (JSON):\n{json.dumps(data, default=str)}\n\n"
        "Answer using ONLY the numbers and items above."
    )

    body = json.dumps(
        {
            "model": model,
            "temperature": 0.2,
            "max_tokens": 500,
            "messages": [
                {"role": "system", "content": system_prompt},
                {"role": "user", "content": user_payload},
            ],
        }
    ).encode("utf-8")

    req = urllib.request.Request(
        GROQ_API_URL,
        data=body,
        headers={
            "Authorization": f"Bearer {api_key}",
            "Content-Type": "application/json",
        },
        method="POST",
    )

    try:
        with urllib.request.urlopen(req, timeout=15) as resp:
            parsed = json.loads(resp.read().decode("utf-8"))
            text = parsed["choices"][0]["message"]["content"].strip()
            return text, True, "ok"
    except (urllib.error.URLError, urllib.error.HTTPError, KeyError, TimeoutError, ValueError):
        reason = "Groq API is temporarily unavailable, so this answer was formatted directly from your verified database records."
        return _format_structured_fallback(intent, portal_type, data, reason), False, "unavailable"
