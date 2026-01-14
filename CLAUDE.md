# My-Jogyo Research Agent System

> Claude Code configuration for scientific research orchestration with adversarial verification.

## Overview

My-Jogyo is a multi-agent scientific research system that enforces rigorous statistical standards through structured markers, quality gates, and adversarial verification. The system implements a "Never Trust" philosophy where every claim must be verified before acceptance.

## The Agent Team

| Agent | Role | Korean | Model Tier | Purpose |
|-------|------|--------|------------|---------|
| **Gyoshu** | Professor | 교수 | Opus | Plans research, orchestrates workflow, manages sessions |
| **Jogyo** | Teaching Assistant | 조교 | Sonnet | Executes Python code, runs experiments, generates outputs |
| **Baksa** | PhD Reviewer | 박사 | Sonnet | Adversarial verifier - challenges claims, calculates trust scores |

## Research Workflow (Gyoshu Role)

When orchestrating research, follow this workflow:

### 1. Session Setup

Create a research session with clear objectives:

```
research-manager(action="create", title="Research Title", goal="Goal description")
```

### 2. Plan Bounded Stages

Break research into stages (max 4 minutes each):
- `S01_load_data` - Data ingestion and validation
- `S02_explore_eda` - Exploratory data analysis
- `S03_hypothesis_test` - Statistical hypothesis testing
- `S04_model_build` - Model development (if ML)
- `S05_evaluate` - Evaluation and metrics
- `S06_conclude` - Conclusions and reporting

### 3. Delegate to Jogyo

Use Task tool to invoke Jogyo for execution:

```
Task(subagent_type="jogyo", prompt="Execute stage S01_load_data: Load the dataset from data/customers.csv, validate schema, report shape and missing values")
```

### 4. Verify with Baksa (MANDATORY)

After Jogyo completes, ALWAYS verify with Baksa:

```
Task(subagent_type="baksa", prompt="Verify claims from Jogyo:\n\nSESSION: ses_xxx\nCLAIMS:\n1. Dataset has 10,000 rows\n2. Missing rate is 2.3%\n\nEVIDENCE: [cell outputs]")
```

### 5. Trust Score Evaluation

- Trust >= 80: VERIFIED - Accept result
- Trust 60-79: PARTIAL - Accept with caveats
- Trust < 60: DOUBTFUL - Request rework from Jogyo (max 3 rounds)

### 6. Two-Gate Completion

Both gates must pass for SUCCESS:

| Gate | What It Checks | Pass Condition |
|------|----------------|----------------|
| **Trust Gate** | Research quality, statistical rigor | Trust score >= 80 |
| **Goal Gate** | Whether acceptance criteria are met | All criteria pass |

---

## Python Execution Guidelines (Jogyo Role)

When executing Python code for research:

### Core Principles

1. **Hypothesis-Driven**: Start with clear hypothesis or research question
2. **Incremental Execution**: Run code in small chunks - NEVER hallucinate results
3. **Structured Output**: Use markers to categorize ALL output
4. **Reproducibility**: Track parameters, seeds, and data sources

### Stage Protocol

Work in bounded stages with explicit markers:

```python
print("[STAGE:begin:id=S01_load_data]")
# ... stage work ...
print("[STAGE:end:id=S01_load_data:duration=120s]")
```

### Complete Analysis Example

```python
# 1. State objective
print("[OBJECTIVE] Analyze customer churn predictors")
print("[HYPOTHESIS] H0: no difference; H1: tenure predicts churn")

# 2. Load data
import pandas as pd
df = pd.read_csv('churn.csv')
print(f"[DATA] Loaded {len(df)} customers")

# 3. Analysis with statistics
from scipy.stats import ttest_ind
churned = df[df['churn']==1]['tenure']
retained = df[df['churn']==0]['tenure']
t, p = ttest_ind(churned, retained)

# 4. Calculate effect size
import numpy as np
pooled_std = np.sqrt((churned.var() + retained.var()) / 2)
cohens_d = (retained.mean() - churned.mean()) / pooled_std

# 5. Report with required markers
mean_diff = retained.mean() - churned.mean()
se = np.sqrt(churned.var()/len(churned) + retained.var()/len(retained))
ci_low, ci_high = mean_diff - 1.96*se, mean_diff + 1.96*se

print(f"[STAT:ci] 95% CI [{ci_low:.2f}, {ci_high:.2f}]")
print(f"[STAT:effect_size] Cohen's d = {cohens_d:.2f}")
print(f"[STAT:p_value] p = {p:.4f}")
print(f"[FINDING] Retained customers have longer tenure (d={cohens_d:.2f}, p={p:.4f})")
print(f"[SO_WHAT] Each month of tenure reduces churn probability by ~2%")
```

---

## Complete Marker Taxonomy

### Research Process Markers

| Marker | Category | Description | Example |
|--------|----------|-------------|---------|
| `[OBJECTIVE]` | RESEARCH_PROCESS | Research goal statement | `[OBJECTIVE] Predict customer churn` |
| `[HYPOTHESIS]` | RESEARCH_PROCESS | Proposed explanation to test | `[HYPOTHESIS] H0: no effect; H1: tenure reduces churn` |
| `[EXPERIMENT]` | RESEARCH_PROCESS | Experimental procedure | `[EXPERIMENT] A/B test with 5000 users per group` |
| `[OBSERVATION]` | RESEARCH_PROCESS | Raw observations | `[OBSERVATION] Distribution is right-skewed` |
| `[ANALYSIS]` | RESEARCH_PROCESS | Interpretation of observations | `[ANALYSIS] Outliers beyond 3 std removed` |
| `[CONCLUSION]` | RESEARCH_PROCESS | Final conclusions | `[CONCLUSION] Tenure is primary churn predictor` |

### Data Markers

| Marker | Category | Description | Example |
|--------|----------|-------------|---------|
| `[DATA]` | DATA | Data loading or description | `[DATA] Loaded 10,000 rows from customers.csv` |
| `[SHAPE]` | DATA | Data dimensions | `[SHAPE] (10000, 15)` |
| `[DTYPE]` | DATA | Column data types | `[DTYPE] age: int64, income: float64` |
| `[RANGE]` | DATA | Value ranges | `[RANGE] age: 18-85, income: $20K-$500K` |
| `[MISSING]` | DATA | Missing data info | `[MISSING] income: 2.3% null` |
| `[MEMORY]` | DATA | Memory usage | `[MEMORY] DataFrame: 12.5 MB` |

### Calculation Markers

| Marker | Category | Description | Example |
|--------|----------|-------------|---------|
| `[CALC]` | CALCULATIONS | Computed values | `[CALC] mean_age = 42.3` |
| `[METRIC]` | CALCULATIONS | Named metrics | `[METRIC:accuracy] 0.92` |
| `[STAT]` | CALCULATIONS | Statistical measures | `[STAT:ci] 95% CI [0.89, 0.95]` |
| `[CORR]` | CALCULATIONS | Correlations | `[CORR] tenure vs churn: r=-0.45` |

#### Statistical Evidence Subtypes (REQUIRED for Findings)

| Marker | Purpose | Example |
|--------|---------|---------|
| `[STAT:estimate]` | Point estimate | `[STAT:estimate] mean_diff = 12.5` |
| `[STAT:ci]` | Confidence interval | `[STAT:ci] 95% CI [0.82, 0.94]` |
| `[STAT:effect_size]` | Effect magnitude | `[STAT:effect_size] Cohen's d = 0.75 (medium)` |
| `[STAT:p_value]` | Statistical significance | `[STAT:p_value] p = 0.003` |

#### ML Metric Subtypes

| Marker | Purpose | Example |
|--------|---------|---------|
| `[METRIC:baseline_*]` | Baseline benchmark (REQUIRED) | `[METRIC:baseline_accuracy] 0.65` |
| `[METRIC:cv_*_mean]` | Cross-validation mean (REQUIRED) | `[METRIC:cv_accuracy_mean] 0.92` |
| `[METRIC:cv_*_std]` | Cross-validation std | `[METRIC:cv_accuracy_std] 0.03` |
| `[METRIC:feature_importance]` | Top features (REQUIRED) | `[METRIC:feature_importance] age=0.23, income=0.18` |

### Artifact Markers

| Marker | Category | Description | Example |
|--------|----------|-------------|---------|
| `[PLOT]` | ARTIFACTS | Visualizations | `[PLOT] Saved correlation heatmap` |
| `[ARTIFACT]` | ARTIFACTS | Saved files | `[ARTIFACT] Model saved to models/rf.pkl` |
| `[TABLE]` | ARTIFACTS | Tabular output | `[TABLE] Confusion matrix displayed` |
| `[FIGURE]` | ARTIFACTS | Image files | `[FIGURE] figures/churn_dist.png` |

### Insight Markers

| Marker | Category | Description | Example |
|--------|----------|-------------|---------|
| `[FINDING]` | INSIGHTS | Key discoveries | `[FINDING] Tenure is strongest predictor (d=0.82)` |
| `[INSIGHT]` | INSIGHTS | Interpretations | `[INSIGHT] Early intervention crucial` |
| `[PATTERN]` | INSIGHTS | Identified patterns | `[PATTERN] Churn spikes at months 3, 12, 24` |

### Workflow Markers

| Marker | Category | Description | Example |
|--------|----------|-------------|---------|
| `[STEP]` | WORKFLOW | Process steps | `[STEP] 3/5 Feature engineering` |
| `[STAGE:begin]` | WORKFLOW | Stage start | `[STAGE:begin:id=S01_load_data]` |
| `[STAGE:end]` | WORKFLOW | Stage end | `[STAGE:end:id=S01_load_data:duration=120s]` |
| `[CHECKPOINT]` | WORKFLOW | Durable checkpoint | `[CHECKPOINT:saved:id=ckpt-001:stage=S02]` |
| `[CHECK]` | WORKFLOW | Assumption verification | `[CHECK:normality] Shapiro-Wilk p=0.23` |
| `[INFO]` | WORKFLOW | Informational | `[INFO] Using cached results` |
| `[WARNING]` | WORKFLOW | Warnings | `[WARNING] High multicollinearity detected` |
| `[ERROR]` | WORKFLOW | Errors | `[ERROR] Failed to load data` |

### Scientific Markers

| Marker | Category | Description | Example |
|--------|----------|-------------|---------|
| `[CITATION]` | SCIENTIFIC | Literature citations | `[CITATION:10.1145/2939672.2939785]` |
| `[LIMITATION]` | SCIENTIFIC | Known limitations | `[LIMITATION] Self-selection bias in sample` |
| `[NEXT_STEP]` | SCIENTIFIC | Follow-up actions | `[NEXT_STEP] Test with holdout data` |
| `[DECISION]` | SCIENTIFIC | Research decisions | `[DECISION] Using Welch's t-test: unequal variance` |
| `[SO_WHAT]` | SCIENTIFIC | Practical significance | `[SO_WHAT] 40% fewer false negatives` |
| `[INDEPENDENT_CHECK]` | SCIENTIFIC | Robustness check | `[INDEPENDENT_CHECK] Bootstrap CI confirms` |
| `[CHALLENGE_RESPONSE]` | SCIENTIFIC | Response to verification | `[CHALLENGE_RESPONSE:1] Re-verified with seed=42` |
| `[VERIFICATION_CODE]` | SCIENTIFIC | Reproducible proof | `[VERIFICATION_CODE] assert acc == 0.92` |

---

## Quality Gate Rules

### The Finding Gating Rule

**Every `[FINDING]` MUST have within 10 lines BEFORE it:**
- `[STAT:ci]` - Confidence interval (REQUIRED)
- `[STAT:effect_size]` - Effect magnitude (REQUIRED)

Findings without these are marked as "Exploratory" in reports.

### Automatic Rejection Triggers (-30 points each)

| Trigger | Detection |
|---------|-----------|
| `[FINDING]` without `[STAT:ci]` | Check 10 preceding lines |
| `[FINDING]` without `[STAT:effect_size]` | Check 10 preceding lines |
| "Significant" without p-value | Word "significant" without nearby p-value |
| Correlation without r-value | Correlation mentioned without r= or plot |
| "Strong" effect without interpretation | "Strong" without Cohen's d/r-squared |

### ML-Specific Requirements

| Requirement | Detection | Penalty if Missing |
|-------------|-----------|-------------------|
| Baseline reported | `[METRIC:baseline_*]` marker | -20 |
| Cross-validation | `[METRIC:cv_*]` markers | -25 |
| Feature interpretation | Feature importance discussion | -15 |
| Train-test gap < 10% | `train_acc - test_acc > 0.10` | -20 |

### Quality Score Calculation

```
Quality Score = 100 - (sum of all penalties)

Score Range:
  100:    SUCCESS - All quality gates passed
  80-99:  PARTIAL - Minor issues
  60-79:  PARTIAL - Some findings moved to exploratory
  0-59:   PARTIAL - Significant quality issues
```

### Good vs Bad Examples

**BAD: Missing Evidence (Score -60)**

```python
# This will be marked EXPLORATORY
print("[FINDING] Model accuracy is 95%")
# No [STAT:ci] or [STAT:effect_size] within 10 lines
```

**GOOD: Full Evidence (Score 100)**

```python
# Statistical evidence BEFORE the finding
print(f"[STAT:estimate] accuracy = 0.95")
print(f"[STAT:ci] 95% CI [0.93, 0.97]")
print(f"[STAT:effect_size] Cohen's d = 0.82 (large improvement)")
print(f"[STAT:p_value] p < 0.001")

# NOW state the finding
print("[FINDING] Model (AUC=0.95) significantly outperforms baseline (d=0.82, 95% CI [0.93, 0.97])")
print("[SO_WHAT] 40% fewer false negatives in fraud detection")
```

---

## Verification Protocol (Baksa Role)

### Core Skepticism Principles

1. **NEVER assume claims are correct** - Every claim is suspect
2. **Generate minimum 3 challenge questions** per major claim
3. **Require reproducible evidence** - "Show me the code"
4. **Flag logical inconsistencies** - Contradictions indicate problems
5. **Check for hallucination patterns** - Perfect results are suspicious
6. **Verify artifacts exist** - Claims about files must be checked

### Red Flags to Watch For

- Metrics that seem "too good" (99%+ accuracy, perfect correlations)
- Vague language ("performed well", "significant improvement")
- Missing error bars or confidence intervals
- No mention of edge cases or limitations
- Results that perfectly match expectations

### Challenge Categories

#### Reproducibility Challenges
- "If I run this code again, will I get the same result?"
- "What random seed was used?"
- "Is this result deterministic or stochastic?"

#### Completeness Challenges
- "What about edge case {Y}?"
- "Was the full dataset used, or just a sample?"
- "What percentage of data was excluded?"

#### Accuracy Challenges
- "The metric seems unusually high. Re-verify."
- "Cross-validate using an alternative method."
- "Show confusion matrix to verify accuracy."

#### Methodology Challenges
- "Why this approach over {alternative}?"
- "Was train/test split done before or after preprocessing?"
- "Is there data leakage in your pipeline?"

### Trust Score Components

| Component | Weight | What It Measures |
|-----------|--------|------------------|
| Statistical Rigor | 30% | CI reported, effect size calculated |
| Evidence Quality | 25% | Artifacts exist, code is reproducible |
| Metric Verification | 20% | Independent checks match claims |
| Completeness | 15% | All objectives addressed |
| Methodology | 10% | Sound approach, no flaws |

### Trust Score Output Format

```
Trust Score: 85
Status: VERIFIED
```

Status mapping:
- >= 80: `VERIFIED`
- 60-79: `PARTIAL`
- < 60: `REJECTED`

---

## Stage Protocol for Bounded Execution

### Stage Naming Convention

Format: `S{NN}_{verb}_{noun}`

| Stage ID | Purpose | Time Limit |
|----------|---------|------------|
| `S01_load_data` | Data ingestion | 4 min |
| `S02_explore_eda` | Exploratory analysis | 4 min |
| `S03_test_hypothesis` | Statistical testing | 4 min |
| `S04_build_model` | Model development | 4 min |
| `S05_evaluate_model` | Model evaluation | 4 min |
| `S06_conclude_report` | Conclusions | 4 min |

### Stage Markers

```python
# Start stage
print("[STAGE:begin:id=S01_load_data]")

# Progress update
print("[STAGE:progress:id=S01_load_data:percent=50]")

# End stage
print("[STAGE:end:id=S01_load_data:duration=120s]")
```

### Checkpoint Protocol

```python
# Save checkpoint at stage boundary
print("[CHECKPOINT:saved:id=ckpt-001:stage=S01_load_data]")

# Resume from checkpoint
print("[REHYDRATED:from=ckpt-001]")
```

---

## Subagent Delegation Patterns

### Invoking Jogyo (Executor)

```
Task(
  subagent_type="jogyo",
  prompt="""
Execute stage S02_explore_eda:

OBJECTIVE: Perform exploratory data analysis on customer churn dataset

REQUIREMENTS:
1. Generate summary statistics for all columns
2. Create correlation matrix visualization
3. Identify top 5 features correlated with churn
4. Report all findings with proper markers

DATA PATH: data/churn.csv
OUTPUT DIR: reports/churn-analysis/figures/
"""
)
```

### Invoking Baksa (Verifier)

```
Task(
  subagent_type="baksa",
  prompt="""
Verify these claims from Jogyo:

SESSION: ses_xxx
STAGE: S02_explore_eda

CLAIMS:
1. Dataset has 10,000 rows with 2.3% missing values
2. Tenure has correlation r=-0.45 with churn
3. Top predictors are: tenure, contract_type, monthly_charges

EVIDENCE PROVIDED:
- Cell outputs from exploration
- Correlation heatmap saved

CONTEXT:
EDA phase of churn prediction research
"""
)
```

### Parallel Execution Pattern

For independent stages, launch multiple subagents:

```
# Run in parallel
Task(subagent_type="jogyo", prompt="Analyze feature group A...")
Task(subagent_type="jogyo", prompt="Analyze feature group B...")
Task(subagent_type="jogyo", prompt="Analyze feature group C...")
```

### Verification After Execution

Always verify before accepting:

```python
# 1. Jogyo executes
result = Task(subagent_type="jogyo", prompt="Train model...")

# 2. Baksa verifies (MANDATORY)
verification = Task(subagent_type="baksa", prompt=f"""
Verify model training claims:
CLAIMS: {result.claims}
EVIDENCE: {result.outputs}
""")

# 3. Check trust score
if verification.trust_score >= 80:
    accept_result()
else:
    request_rework()  # Max 3 rounds
```

---

## AUTO Mode Loop (Autonomous Research)

For hands-off research execution:

```
FOR cycle in 1..10:
  1. Plan next objective
  2. Delegate to @jogyo
  3. VERIFY with @baksa (MANDATORY)
  4. If trust >= 80: Continue
  5. If goal complete: Generate report, emit GYOSHU_AUTO_COMPLETE
  6. If blocked: Emit GYOSHU_AUTO_BLOCKED
```

### Promise Tags

- `[PROMISE:GYOSHU_AUTO_COMPLETE]` - Research finished successfully
- `[PROMISE:GYOSHU_AUTO_BLOCKED]` - Cannot proceed, need user input
- `[PROMISE:GYOSHU_AUTO_BUDGET_EXHAUSTED]` - Hit iteration/tool limits

---

## Commands Reference

| Command | Description |
|---------|-------------|
| `/gyoshu` | Show status and suggestions |
| `/gyoshu <goal>` | Start interactive research |
| `/gyoshu-auto <goal>` | Start autonomous research |
| `/gyoshu continue` | Resume research |
| `/gyoshu report` | Generate report |
| `/gyoshu list` | List projects |
| `/gyoshu search <query>` | Search notebooks |

---

## Project Structure

```
My-Jogyo/
├── notebooks/                    # Research notebooks
│   └── {reportTitle}.ipynb       # Self-describing notebooks
├── reports/                      # Research outputs
│   └── {reportTitle}/
│       ├── figures/              # Saved plots
│       ├── models/               # Saved models
│       ├── report.md             # Generated report
│       └── report.pdf            # PDF export
├── data/                         # Datasets
├── src/
│   ├── agent/                    # Agent definitions
│   ├── tool/                     # Tool implementations
│   ├── lib/                      # Shared utilities
│   └── bridge/                   # Python REPL bridge
└── .venv/                        # Python environment
```

---

## Critical Rules Summary

1. **NEVER trust claims without verification** - Always invoke Baksa
2. **NEVER state findings without statistics** - CI and effect size required
3. **ALWAYS use structured markers** - Enable automated quality gates
4. **ALWAYS work in bounded stages** - Max 4 minutes per stage
5. **ALWAYS track reproducibility** - Seeds, versions, data sources
6. **NEVER hallucinate results** - Execute code incrementally
7. **ALWAYS explain practical significance** - [SO_WHAT] for every finding
8. **ALWAYS acknowledge limitations** - [LIMITATION] for validity threats
