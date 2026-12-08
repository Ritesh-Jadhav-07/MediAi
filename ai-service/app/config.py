"""Paths and settings for the MediAI AI microservice."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
MODELS_DIR = ROOT / "saved_models"
KB_DIR = ROOT / "app" / "knowledge_base"

API_PREFIX = "/api/v1"
CORS_ORIGINS = os.getenv(
    "CORS_ORIGINS", "http://localhost:4200,http://localhost:3000,http://localhost:5000"
).split(",")

DISCLAIMER = ("AI preliminary screening only. This is not a medical diagnosis. "
              "Please consult a qualified doctor for medical advice.")
