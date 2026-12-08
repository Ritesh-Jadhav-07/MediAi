# Table 1B - Heart Disease Risk Benchmark

Dataset: UCI Heart Disease (Cleveland), 303 patients, 13 features, binary target. Repeated stratified 5-fold CV (5x3) for baselines; nested 5-fold CV for tuned XGBoost. Mean ± std.

| Model                      | Accuracy      | Precision     | Recall        | F1            | ROC-AUC       |
|:---------------------------|:--------------|:--------------|:--------------|:--------------|:--------------|
| Logistic Regression        | 0.845 ± 0.048 | 0.867 ± 0.059 | 0.784 ± 0.082 | 0.821 ± 0.060 | 0.916 ± 0.036 |
| SVM (RBF)                  | 0.839 ± 0.038 | 0.858 ± 0.059 | 0.784 ± 0.073 | 0.817 ± 0.047 | 0.907 ± 0.041 |
| Random Forest              | 0.832 ± 0.050 | 0.844 ± 0.058 | 0.779 ± 0.091 | 0.807 ± 0.063 | 0.910 ± 0.040 |
| XGBoost (default)          | 0.818 ± 0.040 | 0.824 ± 0.056 | 0.774 ± 0.089 | 0.794 ± 0.051 | 0.893 ± 0.040 |
| XGBoost (tuned, nested CV) | 0.845 ± 0.026 | 0.866 ± 0.026 | 0.784 ± 0.055 | 0.822 ± 0.035 | 0.909 ± 0.029 |
