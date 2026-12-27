from datetime import datetime, timedelta, timezone
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from app.core.sanitizer import sanitize_text
from app.models.commerce import (
    Cart,
    CartItem,
    Dish,
    Order,
    OrderConfirmation,
    OrderItem,
    Restaurant,
    User,
)
from app.models.memory import UserPreferenceMemory
from app.services.guardrails import (
    HIGH_VALUE_THRESHOLD,
    GuardrailViolation,
    check_allergens,
    check_diet,
    check_restaurant_open,
    compute_cart_hash,
    compute_eta_minutes,
    validate_dish_for_user,
)

CONFIRMATION_TTL_MINUTES = 10


async def _get_or_create_cart(db: AsyncSession, user_id: str) -> Cart:
    result = await db.execute(
        select(Cart)
        .options(selectinload(Cart.items).selectinload(CartItem.dish))
        .where(Cart.user_id == user_id)
    )
    cart = result.scalar_one_or_none()
    if not cart:
        cart = Cart(user_id=user_id)
        db.add(cart)
        await db.commit()
        await db.refresh(cart, attribute_names=["items"])
    return cart


async def search_restaurants(
    db: AsyncSession,
    user: User,
    cuisine: str | None = None,
    query: str | None = None,
    max_price: int | None = None,
    min_rating: float | None = None,
    max_eta_mins: int | None = None,
    spice_level: str | None = None,
    only_open: bool = True,
) -> list[dict]:
    stmt = select(Restaurant).options(selectinload(Restaurant.dishes)).where(
        Restaurant.city.ilike(user.city)
    )
    if cuisine:
        stmt = stmt.where(Restaurant.cuisine.ilike(f"%{cuisine}%"))
    if min_rating is not None:
        stmt = stmt.where(Restaurant.rating >= min_rating)
    if only_open:
        stmt = stmt.where(Restaurant.is_open.is_(True))

    restaurants = (await db.execute(stmt)).scalars().all()
    results = []

    for rest in restaurants:
        eta = compute_eta_minutes(user.lat, user.lng, rest.lat, rest.lng, rest.prep_time_mins)
        if max_eta_mins is not None and eta > max_eta_mins:
            continue

        matching_dishes = []
        for dish in rest.dishes:
            if not dish.is_available:
                continue
            try:
                check_allergens(user, dish)
                check_diet(user, dish)
            except GuardrailViolation:
                continue
            if max_price is not None and dish.price > max_price:
                continue
            if spice_level and dish.spice_level.lower() != spice_level.lower():
                continue
            if query and query.lower() not in dish.name.lower() and query.lower() not in rest.name.lower():
                continue
            matching_dishes.append(
                {
                    "dish_id": dish.id,
                    "name": sanitize_text(dish.name),
                    "price": dish.price,
                    "veg_type": dish.veg_type,
                    "is_jain": dish.is_jain,
                    "spice_level": dish.spice_level,
                    "allergens": dish.allergens,
                }
            )

        if not matching_dishes:
            continue

        results.append(
            {
                "restaurant_id": rest.id,
                "name": sanitize_text(rest.name),
                "cuisine": rest.cuisine,
                "rating": rest.rating,
                "eta_minutes": eta,
                "is_open": rest.is_open,
                "description": sanitize_text(rest.description),
                "sample_dishes": matching_dishes[:5],
            }
        )

    results.sort(key=lambda r: (-r["rating"], r["eta_minutes"]))
    return results[:15]


async def get_menu(db: AsyncSession, user: User, restaurant_id: str) -> dict:
    result = await db.execute(
        select(Restaurant)
        .options(selectinload(Restaurant.dishes))
        .where(Restaurant.id == restaurant_id)
    )
    rest = result.scalar_one_or_none()
    if not rest:
        raise GuardrailViolation(f"Restaurant '{restaurant_id}' not found.")

    safe_dishes = []
    for dish in rest.dishes:
        if not dish.is_available:
            continue
        try:
            check_allergens(user, dish)
            check_diet(user, dish)
        except GuardrailViolation:
            continue
        safe_dishes.append(
            {
                "dish_id": dish.id,
                "name": sanitize_text(dish.name),
                "description": sanitize_text(dish.description),
                "price": dish.price,
                "veg_type": dish.veg_type,
                "is_jain": dish.is_jain,
                "spice_level": dish.spice_level,
                "allergens": dish.allergens,
                "prep_time_mins": dish.prep_time_mins,
            }
        )

    return {
        "restaurant_id": rest.id,
        "name": sanitize_text(rest.name),
        "cuisine": rest.cuisine,
        "rating": rest.rating,
        "is_open": rest.is_open,
        "eta_minutes": compute_eta_minutes(user.lat, user.lng, rest.lat, rest.lng, rest.prep_time_mins),
        "description": sanitize_text(rest.description),
        "dishes": safe_dishes,
    }


async def add_to_cart(
    db: AsyncSession,
    user: User,
    dish_id: str,
    quantity: int = 1,
    replace_cart: bool = False,
) -> dict:
    if quantity < 1:
        raise GuardrailViolation("Quantity must be at least 1.")

    result = await db.execute(
        select(Dish).options(selectinload(Dish.restaurant)).where(Dish.id == dish_id)
    )
    dish = result.scalar_one_or_none()
    if not dish:
        raise GuardrailViolation(f"Dish '{dish_id}' not found.")

    validate_dish_for_user(user, dish, dish.restaurant)

    cart = await _get_or_create_cart(db, user.id)
    if cart.restaurant_id and cart.restaurant_id != dish.restaurant_id:
        if not replace_cart:
            raise GuardrailViolation(
                "Your cart has items from another restaurant. Pass replace_cart=True to switch restaurants."
            )
        cart.items.clear()

    cart.restaurant_id = dish.restaurant_id
    existing = next((item for item in cart.items if item.dish_id == dish.id), None)
    if existing:
        existing.quantity += quantity
    else:
        cart.items.append(CartItem(dish_id=dish.id, quantity=quantity))

    await db.commit()
    return await view_cart(db, user)


async def view_cart(db: AsyncSession, user: User) -> dict:
    cart = await _get_or_create_cart(db, user.id)
    if not cart.items:
        return {"restaurant_id": None, "restaurant_name": None, "items": [], "subtotal": 0}

    rest = await db.get(Restaurant, cart.restaurant_id) if cart.restaurant_id else None
    items = [
        {
            "dish_id": item.dish_id,
            "name": sanitize_text(item.dish.name),
            "price": item.dish.price,
            "quantity": item.quantity,
            "line_total": item.dish.price * item.quantity,
        }
        for item in cart.items
    ]
    return {
        "restaurant_id": cart.restaurant_id,
        "restaurant_name": sanitize_text(rest.name) if rest else None,
        "items": items,
        "subtotal": sum(i["line_total"] for i in items),
    }


async def remove_from_cart(db: AsyncSession, user: User, dish_id: str) -> dict:
    cart = await _get_or_create_cart(db, user.id)
    target = next((item for item in cart.items if item.dish_id == dish_id), None)
    if target:
        cart.items.remove(target)
        if not cart.items:
            cart.restaurant_id = None
        await db.commit()
    return await view_cart(db, user)


async def clear_cart(db: AsyncSession, user: User) -> dict:
    cart = await _get_or_create_cart(db, user.id)
    cart.items.clear()
    cart.restaurant_id = None
    await db.commit()
    return {"restaurant_id": None, "restaurant_name": None, "items": [], "subtotal": 0}


async def preview_order(db: AsyncSession, user: User) -> dict:
    cart = await _get_or_create_cart(db, user.id)
    if not cart.items or not cart.restaurant_id:
        raise GuardrailViolation("Your cart is empty.")

    rest = await db.get(Restaurant, cart.restaurant_id)
    if not rest:
        raise GuardrailViolation("Restaurant not found.")
    check_restaurant_open(rest)

    # Re-validate every item in case profile or menu changed
    for item in cart.items:
        validate_dish_for_user(user, item.dish, rest)

    total = sum(item.dish.price * item.quantity for item in cart.items)
    cart_hash = compute_cart_hash([(item.dish_id, item.quantity) for item in cart.items])
    requires_high_value_ack = total > HIGH_VALUE_THRESHOLD

    confirmation = OrderConfirmation(
        user_id=user.id,
        cart_hash=cart_hash,
        total_amount=total,
        requires_high_value_ack=requires_high_value_ack,
        expires_at=datetime.now(timezone.utc) + timedelta(minutes=CONFIRMATION_TTL_MINUTES),
    )
    db.add(confirmation)
    await db.commit()
    await db.refresh(confirmation)

    eta = compute_eta_minutes(user.lat, user.lng, rest.lat, rest.lng, rest.prep_time_mins)
    return {
        "confirmation_id": confirmation.id,
        "expires_at": confirmation.expires_at.isoformat(),
        "restaurant_id": rest.id,
        "restaurant_name": sanitize_text(rest.name),
        "delivery_address": user.address,
        "eta_minutes": eta,
        "total_amount": total,
        "requires_high_value_ack": requires_high_value_ack,
        "warning": (
            f"Order total ₹{total} exceeds ₹{HIGH_VALUE_THRESHOLD}. "
            "Explicit high-value confirmation (confirm_high_value=True) is required."
            if requires_high_value_ack
            else None
        ),
        "items": [
            {
                "dish_id": item.dish_id,
                "name": sanitize_text(item.dish.name),
                "price": item.dish.price,
                "quantity": item.quantity,
            }
            for item in cart.items
        ],
    }


async def place_order(
    db: AsyncSession,
    user: User,
    confirmation_id: str,
    confirm_high_value: bool = False,
) -> dict:
    confirmation = await db.get(OrderConfirmation, confirmation_id)
    if not confirmation or confirmation.user_id != user.id:
        raise GuardrailViolation("Invalid confirmation_id. Call preview_order first.")
    if confirmation.consumed:
        raise GuardrailViolation("This confirmation_id has already been used.")
    if confirmation.expires_at < datetime.now(timezone.utc):
        raise GuardrailViolation("confirmation_id has expired. Call preview_order again.")
    if confirmation.requires_high_value_ack and not confirm_high_value:
        raise GuardrailViolation(
            f"Order total ₹{confirmation.total_amount} exceeds ₹{HIGH_VALUE_THRESHOLD}. "
            "Ask the user to confirm again and pass confirm_high_value=True."
        )

    cart = await _get_or_create_cart(db, user.id)
    if not cart.items or not cart.restaurant_id:
        raise GuardrailViolation("Your cart is empty.")

    current_hash = compute_cart_hash([(item.dish_id, item.quantity) for item in cart.items])
    if current_hash != confirmation.cart_hash:
        raise GuardrailViolation("Cart changed after preview_order. Call preview_order again.")

    rest = await db.get(Restaurant, cart.restaurant_id)
    if not rest:
        raise GuardrailViolation("Restaurant not found.")
    for item in cart.items:
        validate_dish_for_user(user, item.dish, rest)

    eta = compute_eta_minutes(user.lat, user.lng, rest.lat, rest.lng, rest.prep_time_mins)
    order = Order(
        user_id=user.id,
        restaurant_id=rest.id,
        restaurant_name=sanitize_text(rest.name),
        status="PLACED",
        total_amount=confirmation.total_amount,
        eta_minutes=eta,
        delivery_address=user.address,
    )
    for item in cart.items:
        order.items.append(
            OrderItem(
                dish_id=item.dish_id,
                dish_name=sanitize_text(item.dish.name),
                price=item.dish.price,
                quantity=item.quantity,
            )
        )
        # Update preference memory (G2)
        mem_q = await db.execute(
            select(UserPreferenceMemory).where(
                UserPreferenceMemory.user_id == user.id,
                UserPreferenceMemory.dish_id == item.dish_id,
            )
        )
        mem = mem_q.scalar_one_or_none()
        if mem:
            mem.order_count += item.quantity
            mem.last_ordered_at = datetime.now(timezone.utc)
        else:
            db.add(
                UserPreferenceMemory(
                    user_id=user.id,
                    restaurant_id=rest.id,
                    restaurant_name=sanitize_text(rest.name),
                    dish_id=item.dish_id,
                    dish_name=sanitize_text(item.dish.name),
                    order_count=item.quantity,
                )
            )

    confirmation.consumed = True
    cart.items.clear()
    cart.restaurant_id = None
    db.add(order)
    await db.commit()
    await db.refresh(order, attribute_names=["items"])

    return {
        "order_id": order.id,
        "status": order.status,
        "restaurant_name": order.restaurant_name,
        "total_amount": order.total_amount,
        "eta_minutes": order.eta_minutes,
        "delivery_address": order.delivery_address,
        "items": [
            {"dish_id": i.dish_id, "name": i.dish_name, "price": i.price, "quantity": i.quantity}
            for i in order.items
        ],
    }


async def track_order(db: AsyncSession, user: User, order_id: str) -> dict:
    result = await db.execute(
        select(Order)
        .options(selectinload(Order.items))
        .where(Order.id == order_id, Order.user_id == user.id)
    )
    order = result.scalar_one_or_none()
    if not order:
        raise GuardrailViolation(f"Order '{order_id}' not found.")
    return {
        "order_id": order.id,
        "status": order.status,
        "restaurant_name": order.restaurant_name,
        "total_amount": order.total_amount,
        "eta_minutes": order.eta_minutes,
        "updated_at": order.updated_at.isoformat(),
    }


async def cancel_order(db: AsyncSession, user: User, order_id: str) -> dict:
    result = await db.execute(
        select(Order).where(Order.id == order_id, Order.user_id == user.id)
    )
    order = result.scalar_one_or_none()
    if not order:
        raise GuardrailViolation(f"Order '{order_id}' not found.")
    if order.status in ("OUT_FOR_DELIVERY", "DELIVERED", "CANCELLED"):
        raise GuardrailViolation(f"Cannot cancel order in '{order.status}' status.")

    order.status = "CANCELLED"
    await db.commit()
    return {"order_id": order.id, "status": order.status, "message": "Order cancelled."}