import asyncio
import json
from pathlib import Path
from sqlalchemy import select
from app.core.database import AsyncSessionLocal, engine
from app.models import Base, Dish, Restaurant

DATA_DIR = Path(__file__).resolve().parents[2] / "data"


async def seed() -> None:
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)

    restaurants_raw = json.loads((DATA_DIR / "restaurants.json").read_text(encoding="utf-8"))
    dishes_raw = json.loads((DATA_DIR / "dishes.json").read_text(encoding="utf-8"))

    async with AsyncSessionLocal() as db:
        existing_r = (await db.execute(select(Restaurant.id))).scalars().all()
        if existing_r:
            print(f"Already seeded ({len(existing_r)} restaurants). Skipping.")
            return

        restaurants = [
            Restaurant(
                id=r["id"],
                name=r["name"],
                city=r["city"],
                cuisine=r["cuisine"],
                rating=float(r.get("rating", 4.0)),
                prep_time_mins=int(r.get("prep_time_mins", r.get("prep_time", 20))),
                lat=float(r.get("lat", r.get("latitude", 12.9716))),
                lng=float(r.get("lng", r.get("longitude", 77.5946))),
                is_open=bool(r.get("is_open", True)),
                description=r.get("description", ""),
            )
            for r in restaurants_raw
        ]
        db.add_all(restaurants)
        await db.flush()

        dishes = [
            Dish(
                id=d["id"],
                restaurant_id=d["restaurant_id"],
                name=d["name"],
                description=d.get("description", ""),
                price=int(d["price"]),
                veg_type=str(d.get("veg_type", "veg")).lower(),
                is_jain=bool(d.get("is_jain", d.get("jain_friendly", False))),
                spice_level=str(d.get("spice_level", "medium")).lower(),
                allergens=[str(a).strip().lower() for a in d.get("allergens", [])],
                prep_time_mins=int(d.get("prep_time_mins", d.get("prep_time", 15))),
                is_available=bool(d.get("is_available", True)),
            )
            for d in dishes_raw
        ]
        db.add_all(dishes)
        await db.commit()
        print(f"Seeded {len(restaurants)} restaurants and {len(dishes)} dishes into Neon.")


if __name__ == "__main__":
    asyncio.run(seed())