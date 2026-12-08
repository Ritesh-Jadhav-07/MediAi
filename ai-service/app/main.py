"""MediAI AI Microservice - FastAPI entrypoint.

Run (from ai-service/ with venv active):
    uvicorn app.main:app --reload --port 8000
Swagger UI: http://localhost:8000/docs
"""
from contextlib import asynccontextmanager

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.config import API_PREFIX, CORS_ORIGINS
from app.routers import risk_router, symptom_router
from app.services.risk_service import RiskService
from app.services.symptom_service import SymptomService


@asynccontextmanager
async def lifespan(app: FastAPI):
    # Load models once at startup, not per request.
    app.state.symptom_service = SymptomService()
    app.state.risk_service = RiskService()
    yield


app = FastAPI(
    title="MediAI AI Microservice",
    version="0.1.0",
    description="Model 1: Symptom Checker (1A) and Explainable Heart-Risk Prediction (1B). "
                "Called by the MediAI Node.js backend; all inference runs locally.",
    lifespan=lifespan,
)
app.add_middleware(CORSMiddleware, allow_origins=CORS_ORIGINS, allow_methods=["*"], allow_headers=["*"])
app.include_router(symptom_router.router, prefix=API_PREFIX)
app.include_router(risk_router.router, prefix=API_PREFIX)


@app.get("/health", tags=["Health"])
def health():
    return {"status": "ok",
            "models": {"symptom_checker": app.state.symptom_service.info["model"],
                       "heart_risk": app.state.risk_service.meta["model"]}}
