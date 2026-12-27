import asyncio
from collections import defaultdict
from datetime import datetime, timezone

from app.core.database import AsyncSessionLocal
from app.models.commerce import Order

LIFECYCLE_STEPS = [
    ("ACCEPTED", 5),
    ("PREPARING", 8),
    ("OUT_FOR_DELIVERY", 8),
    ("DELIVERED", 8),
]


class OrderEventBus:
    def __init__(self) -> None:
        self._subscribers: dict[str, list[asyncio.Queue]] = defaultdict(list)

    def subscribe(self, order_id: str) -> asyncio.Queue:
        q: asyncio.Queue = asyncio.Queue()
        self._subscribers[order_id].append(q)
        return q

    def unsubscribe(self, order_id: str, q: asyncio.Queue) -> None:
        if q in self._subscribers.get(order_id, []):
            self._subscribers[order_id].remove(q)

    async def publish(self, order_id: str, payload: dict) -> None:
        for q in list(self._subscribers.get(order_id, [])):
            await q.put(payload)


event_bus = OrderEventBus()


async def _run_order_lifecycle(order_id: str) -> None:
    for next_status, delay_secs in LIFECYCLE_STEPS:
        await asyncio.sleep(delay_secs)
        async with AsyncSessionLocal() as db:
            order = await db.get(Order, order_id)
            if not order or order.status in ("CANCELLED", "DELIVERED"):
                return
            order.status = next_status
            order.updated_at = datetime.now(timezone.utc)
            await db.commit()

            await event_bus.publish(
                order_id,
                {
                    "order_id": order.id,
                    "status": order.status,
                    "eta_minutes": 0 if next_status == "DELIVERED" else order.eta_minutes,
                    "updated_at": order.updated_at.isoformat(),
                },
            )


def start_order_simulation(order_id: str) -> None:
    asyncio.create_task(_run_order_lifecycle(order_id))