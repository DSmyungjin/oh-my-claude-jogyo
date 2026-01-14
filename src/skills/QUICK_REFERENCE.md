# My-Jogyo Skills Quick Reference

## Commands

| Command | Description | Mode |
|---------|-------------|------|
| `/gyoshu <goal>` | Start interactive research | Interactive |
| `/gyoshu-auto <goal>` | Start autonomous research | Autonomous |
| `/gyoshu continue [id]` | Resume research | Either |
| `/gyoshu list` | List projects | Info |
| `/gyoshu search <query>` | Search notebooks | Info |
| `/gyoshu report [id]` | Generate report | Info |
| `/gyoshu doctor` | Health check | Diagnostic |

## Research Flow

```
1. CREATE SESSION
   research-manager(action="create", title="...", goal="...")

2. PLAN STAGES (max 4 min each)
   S01_load_data → S02_explore_eda → S03_hypothesis_test
   → S04_model_build → S05_evaluate → S06_conclude

3. EXECUTE via @jogyo
   Task(subagent_type="jogyo", prompt="...")

4. VERIFY via @baksa (MANDATORY)
   Task(subagent_type="baksa", prompt="...")

5. CHECK TRUST SCORE
   >= 80: VERIFIED (continue)
   60-79: PARTIAL (caveats)
   <  60: REJECTED (rework)

6. COMPLETE
   gyoshu-completion(evidence={...})
   research-manager(action="report", reportTitle="...")
```

## Required Markers

### For ALL Findings

```python
# FIRST: Provide evidence (within 10 lines BEFORE finding)
print(f"[STAT:ci] 95% CI [{ci_low:.3f}, {ci_high:.3f}]")
print(f"[STAT:effect_size] Cohen's d = {d:.3f} (medium)")
print(f"[STAT:p_value] p = {p:.4f}")

# THEN: State finding
print(f"[FINDING] Treatment improves outcome (d={d:.2f}, p={p:.4f})")
print(f"[SO_WHAT] 20% reduction in adverse events")
```

### For ML Models

```python
# Baseline (REQUIRED)
print(f"[METRIC:baseline_accuracy] 0.65")

# Cross-validation (REQUIRED)
print(f"[METRIC:cv_accuracy_mean] 0.85")
print(f"[METRIC:cv_accuracy_std] 0.03")

# Improvement
print(f"[METRIC:improvement_over_baseline] 0.20")

# Interpretation (REQUIRED)
print(f"[METRIC:feature_importance] age=0.23, income=0.18")
```

## Code Patterns

### Confidence Interval (Parametric)

```python
from scipy import stats
import numpy as np

mean = np.mean(data)
se = stats.sem(data)
n = len(data)
ci_low, ci_high = stats.t.interval(0.95, n-1, mean, se)

print(f"[STAT:ci] 95% CI [{ci_low:.3f}, {ci_high:.3f}]")
```

### Effect Size (Cohen's d)

```python
import numpy as np

def cohens_d(group1, group2):
    n1, n2 = len(group1), len(group2)
    var1, var2 = np.var(group1, ddof=1), np.var(group2, ddof=1)
    pooled_std = np.sqrt(((n1-1)*var1 + (n2-1)*var2) / (n1+n2-2))
    d = (np.mean(group1) - np.mean(group2)) / pooled_std
    magnitude = "small" if abs(d)<0.5 else "medium" if abs(d)<0.8 else "large"
    return d, magnitude

d, mag = cohens_d(treatment, control)
print(f"[STAT:effect_size] Cohen's d = {d:.3f} ({mag})")
```

### Statistical Test (Welch's t-test)

```python
from scipy import stats

# Welch's t-test (DEFAULT - doesn't assume equal variance)
t_stat, p_value = stats.ttest_ind(group1, group2, equal_var=False)

print(f"[DECISION] Using Welch's t-test: robust to unequal variances")
print(f"[STAT:p_value] p = {p_value:.4f}")
```

### ML Baseline + CV

```python
from sklearn.dummy import DummyClassifier
from sklearn.model_selection import cross_val_score

# Baseline
dummy = DummyClassifier(strategy='most_frequent')
dummy_scores = cross_val_score(dummy, X, y, cv=5)
print(f"[METRIC:baseline_accuracy] {dummy_scores.mean():.3f}")

# Model with CV
scores = cross_val_score(model, X, y, cv=5)
print(f"[METRIC:cv_accuracy_mean] {scores.mean():.3f}")
print(f"[METRIC:cv_accuracy_std] {scores.std():.3f}")

# Improvement
improvement = scores.mean() - dummy_scores.mean()
print(f"[METRIC:improvement_over_baseline] {improvement:.3f}")
```

## Quality Gates

### Automatic Penalties

| Missing Element | Penalty |
|----------------|---------|
| `[STAT:ci]` before `[FINDING]` | -30 |
| `[STAT:effect_size]` before `[FINDING]` | -30 |
| `[METRIC:baseline_*]` for ML | -20 |
| `[METRIC:cv_*]` for ML | -25 |
| Feature interpretation for ML | -15 |
| "Significant" without p-value | -30 |

### Trust Score

```
Score = 100 - (sum of penalties)

>= 80: VERIFIED   - accept result
60-79: PARTIAL    - accept with caveats
<  60: REJECTED   - request rework (max 3 rounds)
```

## Stage Protocol

```python
# Start
print("[STAGE:begin:id=S01_load_data]")

# Work...
print("[OBJECTIVE] Load and validate dataset")
print("[DATA] Loaded 10,000 rows")

# Progress
print("[STAGE:progress:id=S01_load_data:percent=50]")

# End
print("[STAGE:end:id=S01_load_data:duration=120s]")
```

## Checkpoint Protocol

```python
# Save checkpoint
print("[CHECKPOINT:saved:id=ckpt-001:stage=S01_load_data]")

# Later, resume
print("[REHYDRATED:from=ckpt-001]")
```

## AUTO Mode

### Exit Tags

```python
# Success
print("[PROMISE:GYOSHU_AUTO_COMPLETE]")

# Blocked
print("[PROMISE:GYOSHU_AUTO_BLOCKED]")

# Budget exhausted
print("[PROMISE:GYOSHU_AUTO_BUDGET_EXHAUSTED]")
```

### Budgets (Hard Caps)

- maxCycles: 25
- maxToolCalls: 300
- maxTimeMinutes: 180

### Stage Timeout

- Soft: maxDuration (warning)
- Hard: maxDuration + 30s (interrupt)
- Absolute: 600s (10 min max)

## Assumption Checks

### Normality

```python
from scipy import stats

stat, p = stats.shapiro(data)
print(f"[CHECK:normality] Shapiro-Wilk p={p:.4f}")
if p < 0.05:
    print("[CHECK:normality] FAIL - use non-parametric test")
```

### Homogeneity of Variance

```python
from scipy import stats

stat, p = stats.levene(group1, group2)
print(f"[CHECK:homogeneity] Levene's p={p:.4f}")
if p < 0.05:
    print("[DECISION] Use Welch's t-test (equal_var=False)")
```

## Common Workflows

### Hypothesis Test Workflow

```python
# 1. State hypothesis
print("[HYPOTHESIS] H0: no difference; H1: treatment > control")

# 2. Check assumptions
check_normality(treatment)
check_homogeneity(treatment, control)

# 3. Choose test
t, p = stats.ttest_ind(treatment, control, equal_var=False)

# 4. Calculate effect size
d, mag = cohens_d(treatment, control)

# 5. Calculate CI
mean_diff = treatment.mean() - control.mean()
se = np.sqrt(treatment.var()/len(treatment) + control.var()/len(control))
ci_low, ci_high = mean_diff - 1.96*se, mean_diff + 1.96*se

# 6. Report with evidence FIRST
print(f"[STAT:ci] 95% CI [{ci_low:.2f}, {ci_high:.2f}]")
print(f"[STAT:effect_size] Cohen's d = {d:.3f} ({mag})")
print(f"[STAT:p_value] p = {p:.4f}")

# 7. THEN state finding
print(f"[FINDING] Treatment improves outcome (d={d:.2f}, p={p:.4f})")
print(f"[SO_WHAT] Effect size is {mag}, clinically meaningful")
```

### ML Model Workflow

```python
# 1. Baseline
dummy = DummyClassifier(strategy='most_frequent')
baseline_scores = cross_val_score(dummy, X, y, cv=5)
print(f"[METRIC:baseline_accuracy] {baseline_scores.mean():.3f}")

# 2. Model with CV
cv_scores = cross_val_score(model, X, y, cv=5)
print(f"[METRIC:cv_accuracy_mean] {cv_scores.mean():.3f}")
print(f"[METRIC:cv_accuracy_std] {cv_scores.std():.3f}")

# 3. Improvement
improvement = cv_scores.mean() - baseline_scores.mean()
print(f"[METRIC:improvement_over_baseline] {improvement:.3f}")

# 4. CI for improvement
from scipy import stats
ci_low, ci_high = stats.t.interval(0.95, len(cv_scores)-1,
                                    loc=improvement,
                                    scale=stats.sem(cv_scores))
print(f"[STAT:ci] 95% CI [{ci_low:.3f}, {ci_high:.3f}]")

# 5. Effect size (relative improvement)
relative = improvement / baseline_scores.mean()
print(f"[STAT:effect_size] {relative*100:.1f}% relative improvement")

# 6. Interpretation
from sklearn.inspection import permutation_importance
perm_imp = permutation_importance(model, X_test, y_test, n_repeats=30)
top_features = sorted(zip(feature_names, perm_imp.importances_mean),
                     key=lambda x: x[1], reverse=True)[:3]
print(f"[METRIC:feature_importance] {', '.join(f'{k}={v:.3f}' for k,v in top_features)}")

# 7. Finding
print(f"[FINDING] Model achieves {cv_scores.mean():.3f} accuracy, "
      f"{relative*100:.0f}% better than baseline (95% CI [{ci_low:.2f}, {ci_high:.2f}])")
print(f"[SO_WHAT] Reduces false negatives by 40% compared to baseline")
```

## Troubleshooting

### "Finding marked as Exploratory"
→ Add `[STAT:ci]` and `[STAT:effect_size]` within 10 lines BEFORE `[FINDING]`

### "Low trust score from Baksa"
→ Check: CI present? Effect size calculated? Baseline compared? Evidence reproducible?

### "Stage timeout"
→ Simplify objective, split into smaller stages (max 4 min each)

### "Stagnation detected"
→ No progress for 3 cycles - check if code is running, producing output, creating artifacts

### "Quality score < 80"
→ Review penalties: missing CI? Missing effect size? No baseline? Vague language?

## See Also

- `gyoshu/SKILL.md` - Full research orchestration guide
- `gyoshu/gyoshu-start.md` - Session starter patterns
- `data-analysis/SKILL.md` - Complete statistical patterns
- `README.md` - Detailed skill documentation
