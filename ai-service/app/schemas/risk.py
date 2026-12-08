from typing import List, Literal, Optional

from pydantic import BaseModel, Field


class HeartFeatures(BaseModel):
    """UCI Cleveland encoding. See GET /api/v1/risk-features for descriptions."""
    age: int = Field(..., ge=18, le=100)
    sex: Literal[0, 1] = Field(..., description="1 = male, 0 = female")
    cp: Literal[1, 2, 3, 4] = Field(..., description="Chest pain: 1 typical, 2 atypical, 3 non-anginal, 4 asymptomatic")
    trestbps: float = Field(..., ge=70, le=250, description="Resting blood pressure (mm Hg)")
    chol: float = Field(..., ge=80, le=700, description="Serum cholesterol (mg/dl)")
    fbs: Literal[0, 1] = Field(..., description="Fasting blood sugar > 120 mg/dl")
    restecg: Literal[0, 1, 2] = Field(..., description="Resting ECG: 0 normal, 1 ST-T abnormality, 2 LV hypertrophy")
    thalach: float = Field(..., ge=50, le=230, description="Maximum heart rate achieved")
    exang: Literal[0, 1] = Field(..., description="Exercise-induced angina")
    oldpeak: float = Field(..., ge=0, le=10, description="ST depression induced by exercise")
    slope: Literal[1, 2, 3] = Field(..., description="Peak exercise ST slope: 1 up, 2 flat, 3 down")
    ca: Optional[Literal[0, 1, 2, 3]] = Field(None, description="Major vessels coloured by fluoroscopy (optional)")
    thal: Optional[Literal[3, 6, 7]] = Field(None, description="3 normal, 6 fixed defect, 7 reversible defect (optional)")


class RiskPredictRequest(BaseModel):
    risk_type: Literal["heart_disease"] = "heart_disease"
    features: HeartFeatures

    model_config = {"json_schema_extra": {"examples": [{
        "risk_type": "heart_disease",
        "features": {"age": 58, "sex": 1, "cp": 4, "trestbps": 148, "chol": 265, "fbs": 1, "restecg": 2,
                     "thalach": 132, "exang": 1, "oldpeak": 2.1, "slope": 2, "ca": 1, "thal": 7}}]}}


class ShapFactor(BaseModel):
    feature: str
    description: str
    value: Optional[float]
    impact: float = Field(..., description="SHAP value in log-odds; magnitude = strength of contribution")
    direction: Literal["increases_risk", "decreases_risk"]


class RiskPredictResponse(BaseModel):
    risk_type: str
    risk_probability: float
    risk_category: Literal["Low", "Moderate", "High"]
    shap_explanations: List[ShapFactor]
    base_value: float = Field(..., description="Model's average output (log-odds) before patient-specific factors")
    recommended_specialty: str
    model: str
    disclaimer: str
