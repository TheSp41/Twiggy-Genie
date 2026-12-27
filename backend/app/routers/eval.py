from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.security import create_eval_token
from app.core.database import get_db
from app.models.commerce import User
from app.schemas.eval import EvalTokenRequest, EvalTokenResponse

router = APIRouter(prefix="/api/eval", tags=["eval"])

CITY_CENTERS: dict[str, tuple[float, float]] = {
    "Bengaluru": (12.9716, 77.5946),
    "Mumbai": (19.0760, 72.8777),
    "Delhi": (28.6139, 77.2090),
    "Hyderabad": (17.3850, 78.4867),
    "Chennai": (13.0827, 80.2707),
    "Pune": (18.5204, 73.8567),
}


@router.post("/token", response_model=EvalTokenResponse)
async def issue_eval_token(
    body: EvalTokenRequest,
    db: AsyncSession = Depends(get_db),
) -> EvalTokenResponse:
    lat, lng = CITY_CENTERS.get(body.city, (12.9716, 77.5946))

    user = User(
        name=f"Eval User ({body.city})",
        city=body.city,
        address=f"Central {body.city}",
        lat=lat,
        lng=lng,
        diet=body.diet,
        allergens=[a.strip().lower() for a in body.allergens],
        default_budget=body.budget,
        is_eval_user=True,
    )
    db.add(user)
    await db.commit()
    await db.refresh(user)

    token = create_eval_token(user.id)
    return EvalTokenResponse(token=token, user_id=user.id)