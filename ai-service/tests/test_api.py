"""Smoke tests for the Model 1 endpoints.  Run:  python -m pytest -q"""
import pytest
from fastapi.testclient import TestClient

from app.main import app


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:  # runs lifespan -> loads models
        yield c


def test_health(client):
    r = client.get("/health")
    assert r.status_code == 200 and r.json()["status"] == "ok"


def test_symptom_list(client):
    syms = client.get("/api/v1/symptoms").json()["symptoms"]
    assert len(syms) > 100 and {"name", "label", "severity"} <= syms[0].keys()


def test_symptom_check_malaria(client):
    r = client.post("/api/v1/symptom-check", json={
        "symptoms": ["chills", "vomiting", "high_fever", "sweating", "headache", "nausea", "muscle_pain"],
        "duration_days": 3})
    assert r.status_code == 200, r.text
    body = r.json()
    assert len(body["predictions"]) == 3
    assert body["predictions"][0]["disease"] == "Malaria"
    assert body["urgency_level"] in {"Low", "Moderate", "Urgent", "Emergency"}
    assert body["disclaimer"]


def test_symptom_check_heart_attack_is_emergency(client):
    r = client.post("/api/v1/symptom-check", json={
        "symptoms": ["chest_pain", "breathlessness", "sweating", "vomiting"]})
    body = r.json()
    assert body["urgency_level"] == "Emergency"
    assert any(p["recommended_specialty"] == "Cardiologist" for p in body["predictions"])


def test_symptom_names_are_normalised(client):
    r = client.post("/api/v1/symptom-check", json={"symptoms": ["Skin Rash", "ITCHING", "nodal skin eruptions"]})
    assert r.status_code == 200 and r.json()["predictions"][0]["disease"] == "Fungal infection"


def test_unknown_symptom_gives_suggestions(client):
    r = client.post("/api/v1/symptom-check", json={"symptoms": ["hgh_fever"]})
    assert r.status_code == 422
    assert "high_fever" in r.json()["detail"]["unknown_symptoms"][0]["did_you_mean"]


HIGH = {"age": 60, "sex": 1, "cp": 4, "trestbps": 150, "chol": 282, "fbs": 0, "restecg": 2,
        "thalach": 120, "exang": 1, "oldpeak": 2.8, "slope": 2, "ca": 2, "thal": 7}
LOW = {"age": 40, "sex": 0, "cp": 3, "trestbps": 120, "chol": 190, "fbs": 0, "restecg": 0,
       "thalach": 175, "exang": 0, "oldpeak": 0.0, "slope": 1, "ca": 0, "thal": 3}


def test_risk_high_vs_low(client):
    hi = client.post("/api/v1/risk-predict", json={"risk_type": "heart_disease", "features": HIGH}).json()
    lo = client.post("/api/v1/risk-predict", json={"risk_type": "heart_disease", "features": LOW}).json()
    assert hi["risk_category"] == "High" and lo["risk_category"] == "Low"
    assert len(hi["shap_explanations"]) == 5
    assert hi["shap_explanations"][0]["direction"] == "increases_risk"


def test_risk_optional_ca_thal(client):
    f = {k: v for k, v in HIGH.items() if k not in ("ca", "thal")}
    r = client.post("/api/v1/risk-predict", json={"features": f})
    assert r.status_code == 200, r.text


def test_risk_rejects_bad_encoding(client):
    r = client.post("/api/v1/risk-predict", json={"features": {**HIGH, "thal": 2}})
    assert r.status_code == 422
