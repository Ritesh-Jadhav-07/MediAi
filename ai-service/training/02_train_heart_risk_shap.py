"""
MediAI - Model 1B: Heart Disease Risk Predictor + SHAP explanations

Data   : UCI Heart Disease (Cleveland), 303 patients, 13 clinical features.
         Target 'num' 0-4 -> binary (0 = no disease, 1-4 = disease present).
Method : 4 models in leakage-safe sklearn Pipelines (imputation/scaling fit inside each fold),
         Repeated Stratified 5-Fold CV (5x3) -> mean ± std.
         XGBoost hyper-parameters tuned with RandomizedSearchCV and scored with NESTED CV
         (tuning never sees the outer test fold).
XAI    : shap.TreeExplainer on the final XGBoost -> global beeswarm/bar + per-patient waterfall.

Run:  python training/02_train_heart_risk_shap.py
"""
import json
import warnings

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import shap
from sklearn.compose import ColumnTransformer
from sklearn.ensemble import RandomForestClassifier
from sklearn.impute import SimpleImputer
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import RocCurveDisplay, roc_auc_score
from sklearn.model_selection import (RandomizedSearchCV, RepeatedStratifiedKFold,
                                     StratifiedKFold, cross_val_predict, cross_validate)
from sklearn.pipeline import Pipeline
from sklearn.preprocessing import OneHotEncoder, StandardScaler
from sklearn.svm import SVC
from xgboost import XGBClassifier

from common import EVAL, MODELS, RAW, SEED

warnings.filterwarnings("ignore")

# ---------------------------------------------------------------- 1. data
csv = RAW / "heart_cleveland.csv"
if not csv.exists():
    from ucimlrepo import fetch_ucirepo
    d = fetch_ucirepo(id=45)
    pd.concat([d.data.features, d.data.targets], axis=1).to_csv(csv, index=False)

df = pd.read_csv(csv)
FEATURES = ["age", "sex", "cp", "trestbps", "chol", "fbs", "restecg",
            "thalach", "exang", "oldpeak", "slope", "ca", "thal"]
CATEGORICAL = ["cp", "restecg", "slope", "thal"]
NUMERIC = [f for f in FEATURES if f not in CATEGORICAL]
X = df[FEATURES].astype(float)
y = (df["num"] > 0).astype(int).to_numpy()
print(f"Patients: {len(X)}   Disease present: {y.sum()} ({y.mean():.1%})   "
      f"Missing values: {X.isna().sum()[lambda s: s > 0].to_dict()}\n")

# ---------------------------------------------------------------- 2. pipelines
linear_prep = ColumnTransformer([
    ("num", Pipeline([("imp", SimpleImputer(strategy="median")), ("sc", StandardScaler())]), NUMERIC),
    ("cat", Pipeline([("imp", SimpleImputer(strategy="most_frequent")),
                      ("oh", OneHotEncoder(handle_unknown="ignore"))]), CATEGORICAL),
])
xgb_base = dict(eval_metric="logloss", random_state=SEED, n_jobs=1)

pipelines = {
    "Logistic Regression": Pipeline([("prep", linear_prep), ("model", LogisticRegression(max_iter=2000))]),
    "SVM (RBF)": Pipeline([("prep", linear_prep), ("model", SVC(probability=True, random_state=SEED))]),
    "Random Forest": Pipeline([("imp", SimpleImputer(strategy="median")),
                               ("model", RandomForestClassifier(n_estimators=400, random_state=SEED, n_jobs=-1))]),
    "XGBoost (default)": Pipeline([("model", XGBClassifier(n_estimators=200, max_depth=3,
                                                            learning_rate=0.05, **xgb_base))]),
}

param_dist = {
    "model__n_estimators": [100, 200, 300, 500],
    "model__max_depth": [2, 3, 4, 5],
    "model__learning_rate": [0.01, 0.03, 0.05, 0.1],
    "model__subsample": [0.6, 0.8, 1.0],
    "model__colsample_bytree": [0.5, 0.7, 1.0],
    "model__min_child_weight": [1, 3, 5],
    "model__reg_lambda": [1, 5, 10],
}
xgb_search = RandomizedSearchCV(
    Pipeline([("model", XGBClassifier(**xgb_base))]), param_dist, n_iter=25, scoring="roc_auc",
    cv=StratifiedKFold(5, shuffle=True, random_state=SEED), random_state=SEED, n_jobs=-1)

# ---------------------------------------------------------------- 3. benchmark
scoring = ["accuracy", "precision", "recall", "f1", "roc_auc"]
rows = []
for name, pipe in pipelines.items():
    cv = cross_validate(pipe, X, y, scoring=scoring, n_jobs=-1,
                        cv=RepeatedStratifiedKFold(n_splits=5, n_repeats=3, random_state=SEED))
    rows.append({"model": name, **{f"{m}_mean": cv[f"test_{m}"].mean() for m in scoring},
                 **{f"{m}_std": cv[f"test_{m}"].std() for m in scoring}})
    print(f"{name:22s} " + "  ".join(f"{m}={cv[f'test_{m}'].mean():.3f}±{cv[f'test_{m}'].std():.3f}" for m in scoring))

print("Tuning XGBoost with nested CV (takes ~1 min)...")
cv = cross_validate(xgb_search, X, y, scoring=scoring,
                    cv=StratifiedKFold(5, shuffle=True, random_state=SEED + 1))
rows.append({"model": "XGBoost (tuned, nested CV)", **{f"{m}_mean": cv[f"test_{m}"].mean() for m in scoring},
             **{f"{m}_std": cv[f"test_{m}"].std() for m in scoring}})
print(f"{'XGBoost (tuned, nested)':22s} " + "  ".join(f"{m}={cv[f'test_{m}'].mean():.3f}±{cv[f'test_{m}'].std():.3f}" for m in scoring))

results = pd.DataFrame(rows)
results.to_csv(EVAL / "heart_risk_benchmark.csv", index=False)
fmt = lambda r, m: f"{r[m + '_mean']:.3f} ± {r[m + '_std']:.3f}"
table = pd.DataFrame([{"Model": r["model"], "Accuracy": fmt(r, "accuracy"), "Precision": fmt(r, "precision"),
                       "Recall": fmt(r, "recall"), "F1": fmt(r, "f1"), "ROC-AUC": fmt(r, "roc_auc")}
                      for _, r in results.iterrows()])
(EVAL / "heart_risk_table.md").write_text(
    "# Table 1B - Heart Disease Risk Benchmark\n\n"
    f"Dataset: UCI Heart Disease (Cleveland), {len(X)} patients, 13 features, binary target. "
    "Repeated stratified 5-fold CV (5x3) for baselines; nested 5-fold CV for tuned XGBoost. Mean ± std.\n\n"
    + table.to_markdown(index=False) + "\n", encoding="utf-8")

# ---------------------------------------------------------------- 4. ROC curves (out-of-fold)
plt.figure(figsize=(6.5, 6))
ax = plt.gca()
oof_cv = StratifiedKFold(5, shuffle=True, random_state=SEED)
for name, pipe in {**pipelines, "XGBoost (tuned)": xgb_search}.items():
    proba = cross_val_predict(pipe, X, y, cv=oof_cv, method="predict_proba")[:, 1]
    RocCurveDisplay.from_predictions(y, proba, name=f"{name} (AUC={roc_auc_score(y, proba):.3f})", ax=ax)
ax.plot([0, 1], [0, 1], "k--", alpha=0.4)
ax.set_title("Heart Disease Risk - ROC Curves (out-of-fold)")
ax.legend(fontsize=8, loc="lower right")
plt.tight_layout(); plt.savefig(EVAL / "heart_roc_curves.png", dpi=150); plt.close()

# ---------------------------------------------------------------- 5. final model (tuned XGBoost)
xgb_search.fit(X, y)
final = xgb_search.best_estimator_
print(f"\nBest XGBoost params: { {k.replace('model__', ''): v for k, v in xgb_search.best_params_.items()} }")
joblib.dump(final, MODELS / "heart_risk_pipeline.joblib")

# ---------------------------------------------------------------- 6. SHAP
explainer = shap.TreeExplainer(final.named_steps["model"])
sv = explainer(X)
shap.plots.beeswarm(sv, max_display=13, show=False)
plt.title("SHAP Summary - Heart Disease Risk (XGBoost)"); plt.tight_layout()
plt.savefig(EVAL / "heart_shap_beeswarm.png", dpi=150, bbox_inches="tight"); plt.close()
shap.plots.bar(sv, max_display=13, show=False)
plt.title("Mean |SHAP| Feature Importance"); plt.tight_layout()
plt.savefig(EVAL / "heart_shap_importance.png", dpi=150, bbox_inches="tight"); plt.close()

proba_all = final.predict_proba(X)[:, 1]
for label, idx in [("high_risk", int(np.argmax(proba_all))), ("low_risk", int(np.argmin(proba_all)))]:
    shap.plots.waterfall(sv[idx], max_display=10, show=False)
    plt.title(f"Patient #{idx} - predicted risk {proba_all[idx]:.0%}"); plt.tight_layout()
    plt.savefig(EVAL / f"heart_shap_waterfall_{label}.png", dpi=150, bbox_inches="tight"); plt.close()

# ---------------------------------------------------------------- 7. metadata for the API
meta = {
    "model": "XGBoost (tuned)", "features": FEATURES,
    "nested_cv_roc_auc": round(float(results.iloc[-1]["roc_auc_mean"]), 4),
    "risk_thresholds": {"Low": [0.0, 0.3], "Moderate": [0.3, 0.6], "High": [0.6, 1.0]},
    "encoding": {
        "age": "age in years",
        "sex": "1 = male, 0 = female",
        "cp": "chest pain type: 1 typical angina, 2 atypical angina, 3 non-anginal pain, 4 asymptomatic",
        "trestbps": "resting blood pressure (mm Hg)", "chol": "serum cholesterol (mg/dl)",
        "fbs": "fasting blood sugar > 120 mg/dl (1 yes, 0 no)",
        "restecg": "resting ECG: 0 normal, 1 ST-T abnormality, 2 left ventricular hypertrophy",
        "thalach": "maximum heart rate achieved", "exang": "exercise-induced angina (1 yes, 0 no)",
        "oldpeak": "ST depression induced by exercise relative to rest",
        "slope": "slope of peak exercise ST segment: 1 upsloping, 2 flat, 3 downsloping",
        "ca": "number of major vessels coloured by fluoroscopy (0-3)",
        "thal": "thalassemia: 3 normal, 6 fixed defect, 7 reversible defect",
    },
}
(MODELS / "heart_risk_meta.json").write_text(json.dumps(meta, indent=2), encoding="utf-8")
print(f"Saved model -> {MODELS / 'heart_risk_pipeline.joblib'}")
print(f"Saved metrics/plots -> {EVAL}")
