"""Shared paths and helpers for MediAI training scripts."""
import re
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / "data" / "raw"
MODELS = ROOT / "saved_models"
EVAL = ROOT / "evaluation"
KB = ROOT / "app" / "knowledge_base"
SEED = 42

for d in (MODELS, EVAL, KB):
    d.mkdir(parents=True, exist_ok=True)


def clean_symptom(name) -> str:
    """'  dischromic _patches ' -> 'dischromic_patches'."""
    s = str(name).strip().lower()
    s = re.sub(r"\s+", "_", s)
    return re.sub(r"_+", "_", s)


def clean_disease(name) -> str:
    """Strip and collapse internal whitespace: 'Diabetes ' -> 'Diabetes'."""
    return re.sub(r"\s+", " ", str(name)).strip()
