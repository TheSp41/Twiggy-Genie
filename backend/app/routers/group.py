import secrets
import traceback

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.security import get_current_user
from app.models.commerce import Dish, Restaurant, User
from app.services import commerce
from app.services.guardrails import GuardrailViolation
from app.services.sanitizer import sanitize_payload

router = APIRouter(prefix="/api/group", tags=["group"])

# In-memory store (note: resets on server restart; swap for DB table for multi-instance deployments)
_GROUP_SESSIONS: dict[str, dict] = {}


class CreateGroupRequest(BaseModel):
    restaurant_id: str | None = None


class AddGroupItemRequest(BaseModel):
    member_name: str
    dish_id: str
    quantity: int = 1


@router.post("")
async def create_group_session(
    body: CreateGroupRequest,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    restaurant_id = body.restaurant_id
    if not restaurant_id:
        rest = (
            await db.execute(
                select(Restaurant)
                .where(Restaurant.city.ilike(user.city), Restaurant.is_open.is_(True))
                .limit(1)
            )
        ).scalar_one_or_none()
        if not rest:
            raise HTTPException(status_code=404, detail="No open restaurants found")
        restaurant_id = rest.id

    code = secrets.token_urlsafe(4).upper()
    _GROUP_SESSIONS[code] = {
        "code": code,
        "host_user_id": user.id,
        "restaurant_id": restaurant_id,
        "items": [],
    }
    return {"code": code, "restaurant_id": restaurant_id}


@router.get("/{code}")
async def get_group_session(code: str, db: AsyncSession = Depends(get_db)) -> dict:
    session = _GROUP_SESSIONS.get(code.upper())
    if not session:
        raise HTTPException(status_code=404, detail="Group order not found or server restarted")

    rest = await db.get(Restaurant, session["restaurant_id"])
    dishes = (
        await db.execute(
            select(Dish).where(
                Dish.restaurant_id == session["restaurant_id"],
                Dish.is_available.is_(True),
            )
        )
    ).scalars().all()

    subtotal = sum(i["price"] * i["quantity"] for i in session["items"])
    return sanitize_payload(
        {
            "code": session["code"],
            "restaurant_id": session["restaurant_id"],
            "restaurant_name": rest.name if rest else "Restaurant",
            "items": session["items"],
            "subtotal": subtotal,
            "menu": [
                {
                    "dish_id": d.id,
                    "name": d.name,
                    "price": d.price,
                    "veg_type": d.veg_type,
                }
                for d in dishes
            ],
        }
    )


@router.post("/{code}/items")
async def add_group_item(
    code: str,
    body: AddGroupItemRequest,
    db: AsyncSession = Depends(get_db),
) -> dict:
    session = _GROUP_SESSIONS.get(code.upper())
    if not session:
        raise HTTPException(status_code=404, detail="Group order not found or server restarted")

    dish = await db.get(Dish, body.dish_id)
    if not dish or dish.restaurant_id != session["restaurant_id"]:
        raise HTTPException(status_code=404, detail="Dish not found in this restaurant")

    qty = min(20, max(1, body.quantity))
    session["items"].append(
        {
            "member_name": body.member_name.strip()[:40] or "Friend",
            "dish_id": dish.id,
            "name": dish.name,
            "price": dish.price,
            "quantity": qty,
        }
    )
    return {
        "items": session["items"],
        "subtotal": sum(i["price"] * i["quantity"] for i in session["items"]),
    }


@router.post("/{code}/sync-cart")
async def sync_group_to_host_cart(
    code: str,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    session = _GROUP_SESSIONS.get(code.upper())
    if not session:
        raise HTTPException(status_code=404, detail="Group order not found or server restarted")
    if not session["items"]:
        raise HTTPException(status_code=400, detail="Group cart is empty")

    merged: dict[str, int] = {}
    for item in session["items"]:
        dish_id = item["dish_id"]
        merged[dish_id] = merged.get(dish_id, 0) + item["quantity"]

    try:
        await commerce.clear_cart(db, user)
        await db.refresh(user)
        for dish_id, quantity in merged.items():
            await commerce.add_to_cart(
                db,
                user,
                dish_id=dish_id,
                quantity=quantity,
                replace_cart=False,
            )
        return await commerce.view_cart(db, user)
    except GuardrailViolation as exc:
        await db.rollback()
        raise HTTPException(status_code=400, detail=str(exc))
    except Exception as exc:
        await db.rollback()
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"{type(exc).__name__}: {exc}")