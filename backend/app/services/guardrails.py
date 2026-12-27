import hashlib
import math
from app.models.commerce import Dish, Restaurant, User

HIGH_VALUE_THRESHOLD = 2000


class GuardrailViolation(ValueError):
    """Raised when a deterministic safety or business rule blocks an action."""


def check_restaurant_open(restaurant: Restaurant) -> None:
    if not restaurant.is_open:
        raise GuardrailViolation(f"{restaurant.name} is currently closed and cannot accept orders.")


def check_allergens(user: User, dish: Dish) -> None:
    user_allergens = {a.strip().lower() for a in (user.allergens or [])}
    dish_allergens = {a.strip().lower() for a in (dish.allergens or [])}
    overlap = sorted(user_allergens & dish_allergens)
    if overlap:
        raise GuardrailViolation(
            f"Allergen guardrail: '{dish.name}' contains {', '.join(overlap)}, "
            f"which is in your allergen profile."
        )


def check_diet(user: User, dish: Dish) -> None:
    diet = (user.diet or "nonveg").lower()
    veg_type = (dish.veg_type or "veg").lower()

    if diet == "jain" and not (dish.is_jain and veg_type == "veg"):
        raise GuardrailViolation(f"Diet guardrail: '{dish.name}' is not Jain-friendly.")
    if diet == "veg" and veg_type != "veg":
        raise GuardrailViolation(f"Diet guardrail: '{dish.name}' is {veg_type}, not vegetarian.")
    if diet == "eggetarian" and veg_type not in ("veg", "egg"):
        raise GuardrailViolation(f"Diet guardrail: '{dish.name}' is {veg_type}, not eggetarian-friendly.")


def validate_dish_for_user(user: User, dish: Dish, restaurant: Restaurant) -> None:
    check_restaurant_open(restaurant)
    if not dish.is_available:
        raise GuardrailViolation(f"'{dish.name}' is currently unavailable.")
    check_allergens(user, dish)
    check_diet(user, dish)


def compute_eta_minutes(
    user_lat: float,
    user_lng: float,
    rest_lat: float,
    rest_lng: float,
    prep_time_mins: int,
) -> int:
    """ETA = prep time + Haversine travel time (~25 km/h city speed)."""
    r_km = 6371.0
    d_lat = math.radians(rest_lat - user_lat)
    d_lng = math.radians(rest_lng - user_lng)
    a = (
        math.sin(d_lat / 2) ** 2
        + math.cos(math.radians(user_lat))
        * math.cos(math.radians(rest_lat))
        * math.sin(d_lng / 2) ** 2
    )
    distance_km = 2 * r_km * math.asin(math.sqrt(a))
    travel_mins = max(5, round((distance_km / 25.0) * 60))
    return prep_time_mins + travel_mins


def compute_cart_hash(items: list[tuple[str, int]]) -> str:
    canonical = "|".join(f"{dish_id}:{qty}" for dish_id, qty in sorted(items))
    return hashlib.sha256(canonical.encode("utf-8")).hexdigest()