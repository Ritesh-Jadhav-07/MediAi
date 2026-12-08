"""
MediAI - Model 1A: Symptom Checker (symptoms -> disease -> specialty)

Pipeline
  1. Load Kaggle "Disease Symptom Description" dataset (wide format, 17 symptom slots).
  2. Clean names, convert to a binary symptom matrix (one column per symptom).
  3. DEDUPLICATE: the raw 4,920 rows contain only a few hundred unique patterns.
     Evaluating on duplicated rows leaks test rows into training and gives a fake 100%.
  4. Benchmark LR / SVM / RF / XGBoost with Stratified K-Fold CV on the unique rows.
  5. Robustness test: drop 1-2 symptoms from each test case (patients rarely report
     every symptom) and re-score -> the honest number to quote.
  6. Fit the best model on all unique rows and export it + knowledge-base JSONs.

Run:  python training/01_train_symptom_checker.py
"""
import json
import time
import warnings

import joblib
import matplotlib
matplotlib.use("Agg")
import matplotlib.pyplot as plt
import numpy as np
import pandas as pd
import seaborn as sns
from sklearn.ensemble import RandomForestClassifier
from sklearn.linear_model import LogisticRegression
from sklearn.metrics import (accuracy_score, confusion_matrix, f1_score,
                             precision_score, recall_score, roc_auc_score,
                             top_k_accuracy_score)
from sklearn.model_selection import StratifiedKFold
from sklearn.preprocessing import LabelEncoder
from sklearn.svm import SVC
from xgboost import XGBClassifier

from common import EVAL, KB, MODELS, RAW, SEED, clean_disease, clean_symptom

warnings.filterwarnings("ignore")
rng = np.random.default_rng(SEED)

# ---------------------------------------------------------------- 1. load + clean
raw = pd.read_csv(RAW / "dataset.csv")
symptom_cols = [c for c in raw.columns if c.startswith("Symptom")]
raw["Disease"] = raw["Disease"].map(clean_disease)

records = []
for _, row in raw.iterrows():
    syms = sorted({clean_symptom(s) for s in row[symptom_cols].dropna() if str(s).strip()})
    records.append((row["Disease"], syms))

severity = pd.read_csv(RAW / "Symptom-severity.csv")
severity["Symptom"] = severity["Symptom"].map(clean_symptom)
severity_map = severity.drop_duplicates("Symptom").set_index("Symptom")["weight"].to_dict()

all_symptoms = sorted({s for _, syms in records for s in syms} | set(severity_map))
sym_index = {s: i for i, s in enumerate(all_symptoms)}


def to_matrix(symptom_lists):
    X = np.zeros((len(symptom_lists), len(all_symptoms)), dtype=np.int8)
    for r, syms in enumerate(symptom_lists):
        for s in syms:
            X[r, sym_index[s]] = 1
    return X


X_all = to_matrix([s for _, s in records])
y_all = np.array([d for d, _ in records])

# ---------------------------------------------------------------- 2. dedupe
df = pd.DataFrame(X_all, columns=all_symptoms)
df["__disease"] = y_all
n_raw = len(df)
df = df.drop_duplicates().reset_index(drop=True)
n_unique = len(df)
X = df[all_symptoms].to_numpy()
y_text = df["__disease"].to_numpy()

le = LabelEncoder().fit(y_text)
y = le.transform(y_text)
n_classes = len(le.classes_)
min_per_class = int(pd.Series(y).value_counts().min())
n_splits = max(2, min(5, min_per_class))

print(f"Raw rows: {n_raw}  ->  unique rows: {n_unique}  "
      f"({100 * (1 - n_unique / n_raw):.1f}% duplicates removed)")
print(f"Symptoms (features): {len(all_symptoms)}   Diseases (classes): {n_classes}")
print(f"Rows per disease after dedupe: min={min_per_class}, "
      f"max={pd.Series(y).value_counts().max()}  ->  using {n_splits}-fold CV\n")

# ---------------------------------------------------------------- 3. models
MODELS_TO_TEST = {
    "Logistic Regression": lambda: LogisticRegression(max_iter=3000, C=1.0),
    "SVM (RBF)": lambda: SVC(kernel="rbf", probability=True, random_state=SEED),
    "Random Forest": lambda: RandomForestClassifier(n_estimators=300, random_state=SEED, n_jobs=-1),
    "XGBoost": lambda: XGBClassifier(n_estimators=300, max_depth=4, learning_rate=0.1,
                                     subsample=0.9, colsample_bytree=0.8,
                                     eval_metric="mlogloss", random_state=SEED, n_jobs=-1),
}


def drop_symptoms(Xt):
    """Remove 1-2 present symptoms per row at random, keeping at least one."""
    Xn = Xt.copy()
    for r in range(len(Xn)):
        present = np.flatnonzero(Xn[r])
        k = min(rng.integers(1, 3), len(present) - 1)
        if k > 0:
            Xn[r, rng.choice(present, size=k, replace=False)] = 0
    return Xn


def drop_fraction(Xt, frac):
    """Remove a fraction of each row's present symptoms, keeping at least one."""
    Xn = Xt.copy()
    for r in range(len(Xn)):
        present = np.flatnonzero(Xn[r])
        k = min(int(np.ceil(frac * len(present))), len(present) - 1)
        if k > 0:
            Xn[r, rng.choice(present, size=k, replace=False)] = 0
    return Xn


DROP_LEVELS = [0.0, 0.25, 0.5, 0.75]
degradation = []


def scores(y_true, proba):
    pred = proba.argmax(1)
    labels = np.arange(n_classes)
    return {
        "accuracy": accuracy_score(y_true, pred),
        "precision_macro": precision_score(y_true, pred, average="macro", zero_division=0),
        "recall_macro": recall_score(y_true, pred, average="macro", zero_division=0),
        "f1_macro": f1_score(y_true, pred, average="macro", zero_division=0),
        "top3_accuracy": top_k_accuracy_score(y_true, proba, k=3, labels=labels),
        "roc_auc_ovr": roc_auc_score(y_true, proba, multi_class="ovr", labels=labels),
    }


skf = StratifiedKFold(n_splits=n_splits, shuffle=True, random_state=SEED)
rows, oof_pred = [], {}
for name, make in MODELS_TO_TEST.items():
    t0 = time.time()
    clean_f, noisy_f = [], []
    oof = np.zeros(len(y), dtype=int)
    for tr, te in skf.split(X, y):
        m = make().fit(X[tr], y[tr])
        p_clean = m.predict_proba(X[te])
        clean_f.append(scores(y[te], p_clean))
        noisy_f.append(scores(y[te], m.predict_proba(drop_symptoms(X[te]))))
        oof[te] = p_clean.argmax(1)
        for frac in DROP_LEVELS:
            p = m.predict_proba(drop_fraction(X[te], frac))
            degradation.append({"model": name, "symptoms_dropped": frac,
                                "accuracy": accuracy_score(y[te], p.argmax(1)),
                                "top3_accuracy": top_k_accuracy_score(y[te], p, k=3, labels=np.arange(n_classes))})
    oof_pred[name] = oof
    c, n = pd.DataFrame(clean_f), pd.DataFrame(noisy_f)
    row = {"model": name}
    for k in c.columns:
        row[f"{k}_mean"] = c[k].mean()
        row[f"{k}_std"] = c[k].std()
    for k in ("accuracy", "f1_macro", "top3_accuracy"):
        row[f"robust_{k}_mean"] = n[k].mean()
        row[f"robust_{k}_std"] = n[k].std()
    row["train_seconds"] = time.time() - t0
    rows.append(row)
    print(f"{name:20s} acc={row['accuracy_mean']:.3f}±{row['accuracy_std']:.3f}  "
          f"F1={row['f1_macro_mean']:.3f}  AUC={row['roc_auc_ovr_mean']:.3f}  | "
          f"robust acc={row['robust_accuracy_mean']:.3f}  robust top3={row['robust_top3_accuracy_mean']:.3f}  "
          f"({row['train_seconds']:.1f}s)")

results = pd.DataFrame(rows)
results.to_csv(EVAL / "symptom_checker_benchmark.csv", index=False)

# Readable table for slides / paper
fmt = lambda m, s: f"{m:.3f} ± {s:.3f}"
table = pd.DataFrame({
    "Model": results["model"],
    "Accuracy": [fmt(a, b) for a, b in zip(results.accuracy_mean, results.accuracy_std)],
    "Macro-F1": [fmt(a, b) for a, b in zip(results.f1_macro_mean, results.f1_macro_std)],
    "ROC-AUC (OvR)": [fmt(a, b) for a, b in zip(results.roc_auc_ovr_mean, results.roc_auc_ovr_std)],
    "Top-3 Acc": [fmt(a, b) for a, b in zip(results.top3_accuracy_mean, results.top3_accuracy_std)],
    "Robust Acc (1-2 symptoms dropped)": [fmt(a, b) for a, b in zip(results.robust_accuracy_mean, results.robust_accuracy_std)],
    "Robust Top-3": [fmt(a, b) for a, b in zip(results.robust_top3_accuracy_mean, results.robust_top3_accuracy_std)],
})
(EVAL / "symptom_checker_table.md").write_text(
    f"# Table 1A - Symptom Checker Benchmark\n\n"
    f"Dataset: Kaggle Disease Symptom Description; {n_raw} raw rows -> {n_unique} unique rows after "
    f"deduplication; {len(all_symptoms)} symptoms; {n_classes} diseases; {n_splits}-fold stratified CV (mean ± std).\n\n"
    + table.to_markdown(index=False) + "\n", encoding="utf-8")

# ---------------------------------------------------------------- 4. pick + plots
# Choose by robustness (missing-symptom accuracy), the realistic setting.
best_name = results.sort_values(["robust_top3_accuracy_mean", "robust_accuracy_mean"],
                                ascending=False).iloc[0]["model"]
print(f"\nSelected model (best robust performance): {best_name}")

cm = confusion_matrix(y, oof_pred[best_name], labels=np.arange(n_classes))
plt.figure(figsize=(16, 14))
sns.heatmap(cm, xticklabels=le.classes_, yticklabels=le.classes_, cmap="Blues",
            cbar=True, square=True, linewidths=0.3, linecolor="#eee")
plt.title(f"Symptom Checker - Confusion Matrix ({best_name}, out-of-fold, unique rows)")
plt.xlabel("Predicted"); plt.ylabel("Actual")
plt.xticks(fontsize=7, rotation=90); plt.yticks(fontsize=7)
plt.tight_layout(); plt.savefig(EVAL / "symptom_confusion_matrix.png", dpi=150); plt.close()

melt = results.melt(id_vars="model",
                    value_vars=["accuracy_mean", "robust_accuracy_mean", "robust_top3_accuracy_mean"],
                    var_name="metric", value_name="score")
melt["metric"] = melt["metric"].map({"accuracy_mean": "Accuracy (all symptoms)",
                                     "robust_accuracy_mean": "Accuracy (1-2 symptoms missing)",
                                     "robust_top3_accuracy_mean": "Top-3 (1-2 symptoms missing)"})
plt.figure(figsize=(10, 5))
ax = sns.barplot(data=melt, x="model", y="score", hue="metric")
for c in ax.containers:
    ax.bar_label(c, fmt="%.2f", fontsize=8)
plt.ylim(0, 1.08); plt.title("Symptom Checker - Model Comparison"); plt.xlabel(""); plt.ylabel("Score")
plt.legend(loc="lower right", fontsize=8); plt.tight_layout()
plt.savefig(EVAL / "symptom_model_comparison.png", dpi=150); plt.close()

deg = (pd.DataFrame(degradation).groupby(["model", "symptoms_dropped"])
       .agg(accuracy=("accuracy", "mean"), top3_accuracy=("top3_accuracy", "mean")).reset_index())
deg.to_csv(EVAL / "symptom_degradation.csv", index=False)
print("\nStress test - accuracy (top-3) as more symptoms are hidden:")
print(deg.pivot(index="model", columns="symptoms_dropped", values="accuracy").round(3).to_string())
print(deg.pivot(index="model", columns="symptoms_dropped", values="top3_accuracy").round(3).to_string())

fig, axes = plt.subplots(1, 2, figsize=(12, 4.5), sharey=True)
for ax, metric, title in [(axes[0], "accuracy", "Top-1 accuracy"), (axes[1], "top3_accuracy", "Top-3 accuracy")]:
    for name, g in deg.groupby("model"):
        ax.plot(g["symptoms_dropped"] * 100, g[metric], marker="o", label=name)
    ax.set_title(title); ax.set_xlabel("% of patient's symptoms hidden"); ax.grid(alpha=0.3)
    ax.set_xticks([d * 100 for d in DROP_LEVELS])
axes[0].set_ylabel("Score"); axes[1].legend(fontsize=8)
fig.suptitle("Symptom Checker - Robustness to Missing Symptoms (5-fold CV, unique rows)")
plt.tight_layout(); plt.savefig(EVAL / "symptom_robustness_curve.png", dpi=150); plt.close()

# ---------------------------------------------------------------- 5. final fit + export
final = MODELS_TO_TEST[best_name]().fit(X, y)
joblib.dump(final, MODELS / "symptom_model.joblib")
joblib.dump(le, MODELS / "symptom_label_encoder.joblib")
(MODELS / "symptom_list.json").write_text(json.dumps(all_symptoms, indent=1), encoding="utf-8")
(MODELS / "symptom_model_info.json").write_text(json.dumps({
    "model": best_name, "n_features": len(all_symptoms), "n_classes": n_classes,
    "trained_on_unique_rows": n_unique, "cv_folds": n_splits,
    "cv_accuracy": round(float(results.set_index("model").loc[best_name, "accuracy_mean"]), 4),
    "robust_accuracy": round(float(results.set_index("model").loc[best_name, "robust_accuracy_mean"]), 4),
    "robust_top3_accuracy": round(float(results.set_index("model").loc[best_name, "robust_top3_accuracy_mean"]), 4),
}, indent=2), encoding="utf-8")

# knowledge-base lookups used by the API
(KB / "symptom_severity.json").write_text(json.dumps(severity_map, indent=1), encoding="utf-8")
desc = pd.read_csv(RAW / "symptom_Description.csv")
desc["Disease"] = desc["Disease"].map(clean_disease)
(KB / "disease_descriptions.json").write_text(
    json.dumps(dict(zip(desc["Disease"], desc["Description"])), indent=1), encoding="utf-8")
prec = pd.read_csv(RAW / "symptom_precaution.csv")
prec["Disease"] = prec["Disease"].map(clean_disease)
prec_map = {r["Disease"]: [str(p).strip().capitalize() for p in r.iloc[1:].dropna() if str(p).strip()]
            for _, r in prec.iterrows()}
(KB / "disease_precautions.json").write_text(json.dumps(prec_map, indent=1), encoding="utf-8")

# sanity: every class has a specialty mapping
spec = json.loads((KB / "disease_specialty_map.json").read_text(encoding="utf-8"))["diseases"]
missing = [d for d in le.classes_ if d not in spec]
print("Specialty map coverage:", "OK" if not missing else f"MISSING {missing}")
print(f"\nSaved model -> {MODELS / 'symptom_model.joblib'}")
print(f"Saved metrics/plots -> {EVAL}")
