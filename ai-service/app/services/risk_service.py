"""Model 1B inference: heart-disease risk probability + per-patient SHAP explanation."""
import json

import joblib
import numpy as np
import pandas as pd
import shap

from app.config import DISCLAIMER, MODELS_DIR


class RiskService:
    def __init__(self):
        self.pipeline = joblib.load(MODELS_DIR / "heart_risk_pipeline.joblib")
        self.meta = json.loads((MODELS_DIR / "heart_risk_meta.json").read_text(encoding="utf-8"))
        self.features = self.meta["features"]
        self.explainer = shap.TreeExplainer(self.pipeline.named_steps["model"])

    def category(self, p: float) -> str:
        for name, (lo, hi) in self.meta["risk_thresholds"].items():
            if lo <= p < hi or (name == "High" and p >= lo):
                return name
        return "High"

    def predict(self, features: dict, top_k: int = 5):
        row = pd.DataFrame([[features.get(f) for f in self.features]], columns=self.features).astype(float)
        p = float(self.pipeline.predict_proba(row)[0, 1])
        sv = self.explainer(row)
        values = sv.values[0]
        order = np.argsort(np.abs(values))[::-1][:top_k]
        factors = [{
            "feature": self.features[i],
            "description": self.meta["encoding"].get(self.features[i], ""),
            "value": None if pd.isna(row.iloc[0, i]) else float(row.iloc[0, i]),
            "impact": round(float(abs(values[i])), 4),
            "direction": "increases_risk" if values[i] > 0 else "decreases_risk",
        } for i in order]
        return {
            "risk_type": "heart_disease",
            "risk_probability": round(p, 4),
            "risk_category": self.category(p),
            "shap_explanations": factors,
            "base_value": round(float(np.ravel(sv.base_values)[0]), 4),
            "recommended_specialty": "Cardiologist",
            "model": self.meta["model"],
            "disclaimer": DISCLAIMER,
        }
