from typing import Literal
from pydantic import BaseModel, Field

DietType = Literal["veg", "jain", "eggetarian", "nonveg"]


class EvalTokenRequest(BaseModel):
    diet: DietType = "veg"
    allergens: list[str] = Field(default_factory=list)
    city: str = "Bengaluru"
    budget: int = Field(default=500, ge=50, le=50000)


class EvalTokenResponse(BaseModel):
    token: str
    user_id: str