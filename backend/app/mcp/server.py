from fastmcp import FastMCP
from fastmcp.server.dependencies import get_http_headers

from app.core.security import resolve_user_from_token
from app.core.database import AsyncSessionLocal
from app.models.commerce import User
from app.services import commerce
from app.services.guardrails import GuardrailViolation
from app.services.simulator import start_order_simulation

mcp = FastMCP("Twiggy Genie MCP")


async def _get_mcp_user(db) -> User:
    headers = get_http_headers(include_all=True)
    auth = headers.get("authorization") or headers.get("Authorization") or ""
    if not auth.lower().startswith("bearer "):
        raise ValueError("Unauthorized: Missing 'Authorization: Bearer <token>' header.")
    token = auth.split(" ", 1)[1].strip()
    return await resolve_user_from_token(token, db)


@mcp.tool()
async def search_restaurants(
    cuisine: str | None = None,
    query: str | None = None,
    max_price: int | None = None,
    min_rating: float | None = None,
    max_eta_mins: int | None = None,
    spice_level: str | None = None,
    only_open: bool = True,
) -> dict:
    """Search open restaurants in the user's city filtered by cuisine, query, price, rating, ETA, and spice level."""
    async with AsyncSessionLocal() as db:
        user = await _get_mcp_user(db)
        results = await commerce.search_restaurants(
            db,
            user,
            cuisine=cuisine,
            query=query,
            max_price=max_price,
            min_rating=min_rating,
            max_eta_mins=max_eta_mins,
            spice_level=spice_level,
            only_open=only_open,
        )
        return {"city": user.city, "count": len(results), "restaurants": results}


@mcp.tool()
async def get_menu(restaurant_id: str) -> dict:
    """Get a restaurant's menu filtered for the user's diet and allergens."""
    async with AsyncSessionLocal() as db:
        user = await _get_mcp_user(db)
        try:
            return await commerce.get_menu(db, user, restaurant_id)
        except GuardrailViolation as exc:
            return {"error": str(exc)}


@mcp.tool()
async def add_to_cart(
    dish_id: str,
    quantity: int = 1,
    replace_cart: bool = False,
) -> dict:
    """Add a dish to the user's cart. Enforces allergen, diet, and closed-restaurant guardrails in code."""
    async with AsyncSessionLocal() as db:
        user = await _get_mcp_user(db)
        try:
            return await commerce.add_to_cart(
                db, user, dish_id=dish_id, quantity=quantity, replace_cart=replace_cart
            )
        except GuardrailViolation as exc:
            return {"error": str(exc)}


@mcp.tool()
async def view_cart() -> dict:
    """View the current user's active cart and subtotal."""
    async with AsyncSessionLocal() as db:
        user = await _get_mcp_user(db)
        return await commerce.view_cart(db, user)


@mcp.tool()
async def preview_order() -> dict:
    """Generate an order preview and a short-lived confirmation_id required by place_order."""
    async with AsyncSessionLocal() as db:
        user = await _get_mcp_user(db)
        try:
            return await commerce.preview_order(db, user)
        except GuardrailViolation as exc:
            return {"error": str(exc)}


@mcp.tool()
async def place_order(
    confirmation_id: str,
    confirm_high_value: bool = False,
) -> dict:
    """Place the order using a valid, unexpired confirmation_id from preview_order. Orders over ₹2,000 require confirm_high_value=True."""
    async with AsyncSessionLocal() as db:
        user = await _get_mcp_user(db)
        try:
            order = await commerce.place_order(
                db,
                user,
                confirmation_id=confirmation_id,
                confirm_high_value=confirm_high_value,
            )
            start_order_simulation(order["order_id"])
            return order
        except GuardrailViolation as exc:
            return {"error": str(exc)}


@mcp.tool()
async def track_order(order_id: str) -> dict:
    """Check the current lifecycle status and ETA of an order."""
    async with AsyncSessionLocal() as db:
        user = await _get_mcp_user(db)
        try:
            return await commerce.track_order(db, user, order_id)
        except GuardrailViolation as exc:
            return {"error": str(exc)}


@mcp.tool()
async def cancel_order(order_id: str) -> dict:
    """Cancel an order if it has not yet gone out for delivery."""
    async with AsyncSessionLocal() as db:
        user = await _get_mcp_user(db)
        try:
            return await commerce.cancel_order(db, user, order_id)
        except GuardrailViolation as exc:
            return {"error": str(exc)}


mcp_http_app = mcp.http_app(path="/")