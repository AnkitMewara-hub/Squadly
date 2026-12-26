"""QuadCode FastAPI application entrypoint."""

from pathlib import Path
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles

from app.config import get_settings
from app.database import init_db
from app.routers import auth, company_tracks, contest, dsa, judge, match, mentor, mock_test, queue, squad

settings = get_settings()


@asynccontextmanager
async def lifespan(_app: FastAPI):
    init_db()
    yield


app = FastAPI(
    title="QuadCode API",
    description="Collaborative Pattern-Based DSA Practice Platform — Think solo. Challenge together.",
    version="1.0.0",
    lifespan=lifespan,
)

# Relative paths proxied via Vite handle local dev; include deployed FRONTEND_URL cleanly
cors_origins = list(dict.fromkeys([*settings.cors_origins, settings.frontend_url.rstrip("/")]))
app.add_middleware(
    CORSMiddleware,
    allow_origins=cors_origins,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth.router)
app.include_router(dsa.router)
app.include_router(judge.router)
app.include_router(squad.router)
app.include_router(match.router)
app.include_router(queue.router)
app.include_router(contest.router)
app.include_router(mock_test.router)
app.include_router(company_tracks.router)
app.include_router(mentor.router)

# Serve user-uploaded profile avatars cleanly
UPLOADS_DIR = Path(__file__).resolve().parent.parent / "uploads"
UPLOADS_DIR.mkdir(parents=True, exist_ok=True)
app.mount("/uploads", StaticFiles(directory=str(UPLOADS_DIR)), name="uploads")


@app.get("/health", tags=["System"])
def health_check():
    return {
        "status": "ok",
        "app": settings.app_name,
        "judge_provider": settings.judge_provider,
    }
