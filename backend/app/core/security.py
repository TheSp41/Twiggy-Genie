from datetime import datetime, timedelta, timezone
import jwt
from fastapi import Depends, HTTPException, status
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.config import settings
from app.core.database import get_db
from app.models.commerce import User

bearer_scheme = HTTPBearer(auto_error=False)


def create_eval_token(user_id: str) -> str:
    now = datetime.now(timezone.utc)
    payload = {
        "sub": user_id,
        "source": "eval",
        "iat": int(now.timestamp()),
        "exp": int((now + timedelta(hours=settings.EVAL_TOKEN_EXPIRE_HOURS)).timestamp()),
    }
    return jwt.encode(payload, settings.JWT_SECRET, algorithm=settings.JWT_ALGORITHM)


def decode_eval_token(token: str) -> str | None:
    try:
        payload = jwt.decode(token, settings.JWT_SECRET, algorithms=[settings.JWT_ALGORITHM])
        if payload.get("source") == "eval" and payload.get("sub"):
            return str(payload["sub"])
    except jwt.PyJWTError:
        return None
    return None


async def resolve_user_from_token(token: str, db: AsyncSession) -> User:
    # 1. Try Eval JWT first
    eval_user_id = decode_eval_token(token)
    if eval_user_id:
        user = await db.get(User, eval_user_id)
        if not user:
            raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Eval user not found")
        return user

    # 2. Fallback: Clerk JWT (verified via JWKS if configured)
    if settings.CLERK_JWKS_URL:
        try:
            jwks_client = jwt.PyJWKClient(settings.CLERK_JWKS_URL)
            signing_key = jwks_client.get_signing_key_from_jwt(token)
            payload = jwt.decode(token, signing_key.key, algorithms=["RS256"], options={"verify_aud": False})
            clerk_id = payload.get("sub")
            if clerk_id:
                result = await db.execute(select(User).where(User.clerk_id == clerk_id))
                user = result.scalar_one_or_none()
                if not user:
                    user = User(clerk_id=clerk_id)
                    db.add(user)
                    await db.commit()
                    await db.refresh(user)
                return user
        except Exception:
            pass

    raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Invalid or expired bearer token")


async def get_current_user(
    credentials: HTTPAuthorizationCredentials | None = Depends(bearer_scheme),
    db: AsyncSession = Depends(get_db),
) -> User:
    if not credentials or not credentials.credentials:
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Missing bearer token")
    return await resolve_user_from_token(credentials.credentials, db)