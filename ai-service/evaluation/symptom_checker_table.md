# Table 1A - Symptom Checker Benchmark

Dataset: Kaggle Disease Symptom Description; 4920 raw rows -> 304 unique rows after deduplication; 133 symptoms; 41 diseases; 5-fold stratified CV (mean ± std).

| Model               | Accuracy      | Macro-F1      | ROC-AUC (OvR)   | Top-3 Acc     | Robust Acc (1-2 symptoms dropped)   | Robust Top-3   |
|:--------------------|:--------------|:--------------|:----------------|:--------------|:------------------------------------|:---------------|
| Logistic Regression | 1.000 ± 0.000 | 1.000 ± 0.000 | 1.000 ± 0.000   | 1.000 ± 0.000 | 0.990 ± 0.015                       | 1.000 ± 0.000  |
| SVM (RBF)           | 1.000 ± 0.000 | 1.000 ± 0.000 | 1.000 ± 0.000   | 1.000 ± 0.000 | 0.980 ± 0.018                       | 1.000 ± 0.000  |
| Random Forest       | 1.000 ± 0.000 | 1.000 ± 0.000 | 1.000 ± 0.000   | 1.000 ± 0.000 | 0.977 ± 0.009                       | 1.000 ± 0.000  |
| XGBoost             | 0.974 ± 0.019 | 0.957 ± 0.033 | 1.000 ± 0.000   | 1.000 ± 0.000 | 0.802 ± 0.051                       | 0.954 ± 0.014  |
