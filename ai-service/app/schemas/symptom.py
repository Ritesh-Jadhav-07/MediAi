from typing import List, Optional

from pydantic import BaseModel, Field


class SymptomCheckRequest(BaseModel):
    symptoms: List[str] = Field(..., min_length=1, max_length=17,
                                description="Symptom names from GET /api/v1/symptoms (e.g. 'high_fever'). "
                                            "Spaces/case are normalised, so 'High Fever' also works.",
                                examples=[["high_fever", "headache", "chills", "sweating", "vomiting"]])
    age: Optional[int] = Field(None, ge=0, le=120, description="Optional; not used by the model, kept for logging.")
    duration_days: Optional[int] = Field(None, ge=0, le=365,
                                         description="Optional; symptoms lasting 7+ days raise urgency one level.")


class DiseasePrediction(BaseModel):
    disease: str
    confidence: float
    recommended_specialty: str
    description: Optional[str] = None


class SymptomCheckResponse(BaseModel):
    predictions: List[DiseasePrediction]
    urgency_level: str = Field(..., description="Low | Moderate | Urgent | Emergency")
    urgency_reasons: List[str]
    precautions: List[str]
    matched_symptoms: List[str]
    low_confidence: bool = Field(..., description="True when the top prediction is below 30%; ask for more symptoms.")
    model: str
    disclaimer: str
