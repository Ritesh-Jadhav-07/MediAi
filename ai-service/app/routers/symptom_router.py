from fastapi import APIRouter, HTTPException, Request

from app.schemas.symptom import SymptomCheckRequest, SymptomCheckResponse
from app.services.symptom_service import UnknownSymptomsError

router = APIRouter(tags=["Model 1A - Symptom Checker"])


@router.get("/symptoms", summary="List all symptoms the model understands")
def list_symptoms(request: Request):
    return {"symptoms": request.app.state.symptom_service.symptom_catalog()}


@router.post("/symptom-check", response_model=SymptomCheckResponse,
             summary="Predict top-3 likely conditions, doctor specialty and urgency")
def symptom_check(body: SymptomCheckRequest, request: Request):
    try:
        return request.app.state.symptom_service.predict(body.symptoms, body.duration_days)
    except UnknownSymptomsError as e:
        raise HTTPException(status_code=422, detail={
            "message": "Some symptoms are not recognised. Use GET /api/v1/symptoms for valid names.",
            "unknown_symptoms": [{"input": k, "did_you_mean": v} for k, v in e.unknown.items()],
        })
