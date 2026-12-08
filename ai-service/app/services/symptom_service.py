"""Model 1A inference: symptoms -> top-3 diseases + specialty + rule-based urgency."""
import difflib
import json
import re

import joblib
import numpy as np

from app.config import DISCLAIMER, KB_DIR, MODELS_DIR

URGENCY_LEVELS = ["Low", "Moderate", "Urgent", "Emergency"]


def normalise(name: str) -> str:
    s = re.sub(r"\s+", "_", str(name).strip().lower())
    return re.sub(r"_+", "_", s)


class UnknownSymptomsError(ValueError):
    def __init__(self, unknown: dict):
        self.unknown = unknown
        super().__init__(f"Unknown symptoms: {list(unknown)}")


class SymptomService:
    def __init__(self):
        self.model = joblib.load(MODELS_DIR / "symptom_model.joblib")
        self.encoder = joblib.load(MODELS_DIR / "symptom_label_encoder.joblib")
        self.symptoms = json.loads((MODELS_DIR / "symptom_list.json").read_text(encoding="utf-8"))
        self.info = json.loads((MODELS_DIR / "symptom_model_info.json").read_text(encoding="utf-8"))
        self.index = {s: i for i, s in enumerate(self.symptoms)}
        load = lambda f: json.loads((KB_DIR / f).read_text(encoding="utf-8"))
        self.specialty = load("disease_specialty_map.json")["diseases"]
        self.severity = load("symptom_severity.json")
        self.descriptions = load("disease_descriptions.json")
        self.precautions = load("disease_precautions.json")

    def symptom_catalog(self):
        return [{"name": s, "label": s.replace("_", " ").capitalize(), "severity": self.severity.get(s)}
                for s in self.symptoms]

    def predict(self, symptoms, duration_days=None, top_k=3):
        matched, unknown = [], {}
        for raw in symptoms:
            s = normalise(raw)
            if s in self.index:
                matched.append(s)
            else:
                unknown[raw] = difflib.get_close_matches(s, self.symptoms, n=3, cutoff=0.6)
        if unknown:
            raise UnknownSymptomsError(unknown)
        matched = sorted(set(matched))

        x = np.zeros((1, len(self.symptoms)), dtype=np.int8)
        x[0, [self.index[s] for s in matched]] = 1
        proba = self.model.predict_proba(x)[0]
        top = np.argsort(proba)[::-1][:top_k]

        preds = []
        for i in top:
            disease = self.encoder.classes_[i]
            preds.append({
                "disease": disease,
                "confidence": round(float(proba[i]), 4),
                "recommended_specialty": self.specialty.get(disease, {}).get("specialty", "General Physician"),
                "description": self.descriptions.get(disease),
            })

        # ---- rule-based urgency (the dataset has no urgency label) ----
        reasons = []
        top_disease = preds[0]["disease"]
        level = URGENCY_LEVELS.index(self.specialty.get(top_disease, {}).get("urgency", "Moderate"))
        reasons.append(f"Most likely condition '{top_disease}' is rated {URGENCY_LEVELS[level]}.")
        for p in preds:
            if p["confidence"] >= 0.15 and self.specialty.get(p["disease"], {}).get("urgency") == "Emergency":
                level = 3
                reasons.append(f"'{p['disease']}' cannot be ruled out ({p['confidence']:.0%}) - seek emergency care.")
        severity_score = sum(self.severity.get(s, 0) for s in matched)
        if level < 2 and severity_score >= 20:
            level += 1
            reasons.append(f"High combined symptom severity score ({severity_score}).")
        if level < 2 and duration_days is not None and duration_days >= 7:
            level += 1
            reasons.append(f"Symptoms have lasted {duration_days} days.")

        return {
            "predictions": preds,
            "urgency_level": URGENCY_LEVELS[level],
            "urgency_reasons": reasons,
            "precautions": self.precautions.get(top_disease, ["Consult a doctor"]),
            "matched_symptoms": matched,
            "low_confidence": preds[0]["confidence"] < 0.30,
            "model": self.info["model"],
            "disclaimer": DISCLAIMER,
        }
