import uuid
from datetime import datetime, timezone
from sqlalchemy import DateTime, ForeignKey, Integer, String
from sqlalchemy.orm import Mapped, mapped_column
from app.core.database import Base


def utcnow() -> datetime:
    return datetime.now(timezone.utc)


class UserPreferenceMemory(Base):
    __tablename__ = "user_preference_memories"

    id: Mapped[str] = mapped_column(String(64), primary_key=True, default=lambda: str(uuid.uuid4()))
    user_id: Mapped[str] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), index=True)
    restaurant_id: Mapped[str] = mapped_column(String(16))
    restaurant_name: Mapped[str] = mapped_column(String(200))
    dish_id: Mapped[str] = mapped_column(String(16))
    dish_name: Mapped[str] = mapped_column(String(200))
    order_count: Mapped[int] = mapped_column(Integer, default=1)
    last_ordered_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)