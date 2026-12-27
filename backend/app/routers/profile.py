from typing import Literal
from fastapi import APIRouter, Depends
from pydantic import BaseModel, Field
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import get_current_user
from app.core.database import get_db
from app.models.commerce import User
from app.routers.eval import CITY_CENTERS

router = APIRouter(prefix="/api/profile", tags=["profile"])


class ProfileUpdate(BaseModel):
    name: str | None = None
    city: str | None = None
    address: str | None = None
    diet: Literal["veg", "jain", "eggetarian", "nonveg"] | None = None
    allergens: list[str] | None = None
    default_budget: int | None = Field(default=None, ge=50, le=50000)


@router.get("")
async def get_profile(user: User = Depends(get_current_user)) -> dict:
    return {
        "id": user.id,
        "name": user.name,
        "city": user.city,
        "address": user.address,
        "diet": user.diet,
        "allergens": user.allergens,
        "default_budget": user.default_budget,
    }


@router.patch("")
async def update_profile(
    body: ProfileUpdate,
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
) -> dict:
    if body.name is not None:
        user.name = body.name
    if body.city is not None:
        user.city = body.city
        if body.city in CITY_CENTERS:
            user.lat, user.lng = CITY_CENTERS[body.city]
    if body.address is not None:
        user.address = body.address
    if body.diet is not None:
        user.diet = body.diet
    if body.allergens is not None:
        user.allergens = [a.strip().lower() for a in body.allergens]
    if body.default_budget is not None:
        user.default_budget = body.default_budget

    await db.commit()
    await db.refresh(user)
    return await get_profile(user)