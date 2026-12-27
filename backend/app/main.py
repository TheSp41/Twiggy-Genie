from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.routers import group
from app.core.database import engine
from app.mcp.server import mcp_http_app
from app.models import Base
from app.routers import commerce, eval as eval_router, profile,chat


@asynccontextmanager
async def lifespan(app: FastAPI):
    async with engine.begin() as conn:
        await conn.run_sync(Base.metadata.create_all)
    async with mcp_http_app.lifespan(app):
        yield


app = FastAPI(title="Twiggy Genie API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(eval_router.router)
app.include_router(profile.router)
app.include_router(commerce.router)
app.include_router(chat.router)
app.include_router(group.router)
app.mount("/mcp", mcp_http_app)


@app.get("/health")
async def health() -> dict:
    return {"status": "ok"}