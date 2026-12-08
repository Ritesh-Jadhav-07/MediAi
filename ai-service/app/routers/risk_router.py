from fastapi import APIRouter, Request

from app.schemas.risk import RiskPredictRequest, RiskPredictResponse

router = APIRouter(tags=["Model 1B - Risk Prediction + SHAP"])


@router.get("/risk-features", summary="Feature list, encodings and model info for the risk form")
def risk_features(request: Request):
    return request.app.state.risk_service.meta


@router.post("/risk-predict", response_model=RiskPredictResponse,
             summary="Heart-disease risk probability with SHAP explanation (doctor-facing)")
def risk_predict(body: RiskPredictRequest, request: Request):
    return request.app.state.risk_service.predict(body.features.model_dump())
