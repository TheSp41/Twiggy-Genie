import asyncio
import json
from datetime import datetime, timedelta, timezone

from fastapi import APIRouter, Depends, HTTPException
from fastapi.responses import StreamingResponse
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.commerce import Order, User
from app.models.memory import UserPreferenceMemory
from app.services import commerce
from app.services.guardrails import GuardrailViolation
from app.services.simulator import event_bus

router = APIRouter(prefix="/api", tags=["commerce"])

IST = timezone(timedelta(hours=5, minutes=30))


@router.get("/cart")
async def get_cart(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    return await commerce.view_cart(db, user)


@router.delete("/cart/{dish_id}")
async def delete_cart_item(
    dish_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    return await commerce.remove_from_cart(db, user, dish_id)


@router.delete("/cart")
async def delete_cart(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user),
) -> dict:
    return await commerce.clear_cart(db, user)


@router.get("/suggestions")
async def get_suggestions(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    hour = datetime.now(IST).hour
    if 6 <= hour < 11:
        meal = "Breakfast"
        time_prompts = [
            "Quick breakfast under ₹250",
            "Top-rated South Indian breakfast",
        ]
    elif 11 <= hour < 16:
        meal = "Lunch"
        time_prompts = [
            "Best lunch combos under ₹350",
            "Fastest delivery for lunch",
        ]
    elif 16 <= hour < 19:
        meal = "Evening Snacks"
        time_prompts = [
            "Evening snacks & chaat under ₹200",
            "Quick bites near me",
        ]
    elif 19 <= hour < 23:
        meal = "Dinner"
        time_prompts = [
            "Top-rated dinner under ₹400",
            "Comfort food for dinner",
        ]
    else:
        meal = "Late Night"
        time_prompts = [
            "Late-night cravings open now",
            "Quick snacks under ₹300",
        ]

    res = await db.execute(
        select(UserPreferenceMemory)
        .where(UserPreferenceMemory.user_id == user.id)
        .order_by(
            UserPreferenceMemory.order_count.desc(),
            UserPreferenceMemory.last_ordered_at.desc(),
        )
        .limit(2)
    )
    prefs = res.scalars().all()

    usual_prompts = [
        f"Order my usual: {p.dish_name} from {p.restaurant_name}" for p in prefs
    ]
    return {"meal": meal, "prompts": usual_prompts + time_prompts}


@router.get("/orders")
async def list_orders(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> list[dict]:
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.user_id == user.id)
        .order_by(Order.created_at.desc())
    )
    orders = result.scalars().all()
    return [
        {
            "order_id": o.id,
            "restaurant_name": o.restaurant_name,
            "status": o.status,
            "total_amount": o.total_amount,
            "eta_minutes": o.eta_minutes,
            "created_at": o.created_at.isoformat(),
            "items": [
                {
                    "dish_id": i.dish_id,
                    "name": i.dish_name,
                    "price": i.price,
                    "quantity": i.quantity,
                }
                for i in o.items
            ],
        }
        for o in orders
    ]


@router.post("/orders/{order_id}/cancel")
async def cancel_user_order(
    order_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    try:
        return await commerce.cancel_order(db, user, order_id)
    except GuardrailViolation as exc:
        raise HTTPException(status_code=400, detail=str(exc))


@router.get("/orders/{order_id}/events")
async def stream_order_events(
    order_id: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
):
    order = (
        await db.execute(
            select(Order).where(Order.id == order_id, Order.user_id == user.id)
        )
    ).scalar_one_or_none()
    if not order:
        raise HTTPException(status_code=404, detail="Order not found")

    async def event_generator():
        yield f"data: {json.dumps({'order_id': order.id, 'status': order.status, 'eta_minutes': order.eta_minutes})}\n\n"
        if order.status in ("DELIVERED", "CANCELLED"):
            return

        queue = event_bus.subscribe(order_id)
        try:
            while True:
                try:
                    payload = await asyncio.wait_for(queue.get(), timeout=30.0)
                    yield f"data: {json.dumps(payload)}\n\n"
                    if payload.get("status") in ("DELIVERED", "CANCELLED"):
                        break
                except asyncio.TimeoutError:
                    yield ": keep-alive\n\n"
        finally:
            event_bus.unsubscribe(order_id, queue)

    return StreamingResponse(event_generator(), media_type="text/event-stream")