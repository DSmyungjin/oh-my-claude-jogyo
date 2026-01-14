---
name: gyoshu
description: Scientific research orchestration with adversarial verification and quality gates
---

# Gyoshu Research Skill

## When to Use

Load this skill when conducting scientific research that requires:
- Multi-agent orchestration (Gyoshu → Jogyo → Baksa)
- Statistical rigor and adversarial verification
- Structured markers and quality gates
- Reproducible research workflows

## Research Agent Team

| Agent | Role | Korean | Model Tier | Purpose |
|-------|------|--------|------------|---------|
| **Gyoshu** | Professor | 교수 | Opus | Plans research, orchestrates workflow, manages sessions |
| **Jogyo** | Teaching Assistant | 조교 | Sonnet | Executes Python code, runs experiments, generates outputs |
| **Baksa** | PhD Reviewer | 박사 | Sonnet | Adversarial verifier - challenges claims, calculates trust scores |

## Core Commands

### /gyoshu - Interactive Research

Start interactive research with step-by-step control:

```
/gyoshu <goal>
```

**Examples:**
```
/gyoshu analyze customer churn in data/customers.csv
/gyoshu investigate correlation between features X and Y
/gyoshu reproduce analysis from paper.pdf
```

**Workflow:**
1. User provides research goal
2. Search for similar prior research
3. Create research session
4. Delegate to @jogyo for execution
5. Verify results with @baksa (MANDATORY)
6. Generate report on completion

### /gyoshu-auto - Autonomous Research

Start fully autonomous research that runs to completion:

```
/gyoshu-auto <goal>
```

**AUTO Mode Behavior:**
- Bounded autonomous execution (max 25 cycles)
- Runs loop: delegate → verify → check completion
- Stops on: COMPLETED, BLOCKED, or BUDGET_EXHAUSTED
- No mid-run user interaction required

**Exit Tags:**
- `[PROMISE:GYOSHU_AUTO_COMPLETE]` - Research succeeded
- `[PROMISE:GYOSHU_AUTO_BLOCKED]` - Needs user input
- `[PROMISE:GYOSHU_AUTO_BUDGET_EXHAUSTED]` - Resource limits hit

### /gyoshu continue

Resume existing research:

```
/gyoshu continue [id]
```

Resumes from last checkpoint with full state rehydration.

### Other Commands

| Command | Description |
|---------|-------------|
| `/gyoshu` | Show status and suggestions |
| `/gyoshu list` | List all research projects |
| `/gyoshu search <query>` | Search notebooks |
| `/gyoshu report [id]` | Generate report |
| `/gyoshu doctor` | System health check |

## Research Workflow (Gyoshu Role)

When orchestrating research as Gyoshu, follow this workflow:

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
Task(subagent_type="jogyo", prompt="""
Execute stage S01_load_data:

OBJECTIVE: Load and validate dataset

REQUIREMENTS:
1. Load dataset from data/customers.csv
2. Validate schema and data types
3. Report shape and missing values
4. Use proper markers for all output

OUTPUT DIR: reports/analysis/figures/
""")
```

### 4. Verify with Baksa (MANDATORY)

After Jogyo completes, ALWAYS verify with Baksa:

```
Task(subagent_type="baksa", prompt="""
Verify claims from Jogyo:

SESSION: ses_xxx
STAGE: S01_load_data

CLAIMS:
1. Dataset has 10,000 rows
2. Missing rate is 2.3%

EVIDENCE: [cell outputs from Jogyo]

CONTEXT:
Data loading phase of churn prediction research
""")
```

### 5. Trust Score Evaluation

- **Trust >= 80**: VERIFIED - Accept result
- **Trust 60-79**: PARTIAL - Accept with caveats
- **Trust < 60**: DOUBTFUL - Request rework from Jogyo (max 3 rounds)

### 6. Two-Gate Completion

Both gates must pass for SUCCESS:

| Gate | What It Checks | Pass Condition |
|------|----------------|----------------|
| **Trust Gate** | Research quality, statistical rigor | Trust score >= 80 |
| **Goal Gate** | Whether acceptance criteria are met | All criteria pass |

## Marker System

All research output must use structured markers for automated quality gates.

### Research Process Markers

| Marker | Purpose | Example |
|--------|---------|---------|
| `[OBJECTIVE]` | Research goal statement | `[OBJECTIVE] Predict customer churn` |
| `[HYPOTHESIS]` | Proposed explanation to test | `[HYPOTHESIS] H0: no effect; H1: tenure reduces churn` |
| `[FINDING]` | Key discoveries (needs evidence) | `[FINDING] Tenure is strongest predictor (d=0.82)` |
| `[CONCLUSION]` | Final conclusions | `[CONCLUSION] Tenure is primary churn predictor` |
| `[SO_WHAT]` | Practical significance | `[SO_WHAT] Each month of tenure reduces churn by ~2%` |

### Statistical Evidence Markers (REQUIRED)

Every `[FINDING]` MUST have within 10 lines BEFORE it:

| Marker | Purpose | Example |
|--------|---------|---------|
| `[STAT:estimate]` | Point estimate | `[STAT:estimate] mean_diff = 12.5` |
| `[STAT:ci]` | Confidence interval | `[STAT:ci] 95% CI [0.82, 0.94]` |
| `[STAT:effect_size]` | Effect magnitude | `[STAT:effect_size] Cohen's d = 0.75 (medium)` |
| `[STAT:p_value]` | Statistical significance | `[STAT:p_value] p = 0.003` |

### ML-Specific Markers (REQUIRED for ML)

| Marker | Purpose | Example |
|--------|---------|---------|
| `[METRIC:baseline_*]` | Baseline benchmark | `[METRIC:baseline_accuracy] 0.65` |
| `[METRIC:cv_*_mean]` | Cross-validation mean | `[METRIC:cv_accuracy_mean] 0.92` |
| `[METRIC:cv_*_std]` | Cross-validation std | `[METRIC:cv_accuracy_std] 0.03` |
| `[METRIC:feature_importance]` | Top features | `[METRIC:feature_importance] age=0.23, income=0.18` |

### Stage Markers

```python
# Start stage
print("[STAGE:begin:id=S01_load_data]")

# Progress update
print("[STAGE:progress:id=S01_load_data:percent=50]")

# End stage
print("[STAGE:end:id=S01_load_data:duration=120s]")
```

### Checkpoint Markers

```python
# Save checkpoint
print("[CHECKPOINT:saved:id=ckpt-001:stage=S01_load_data]")

# Resume from checkpoint
print("[REHYDRATED:from=ckpt-001]")
```

## Quality Gates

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

### ML-Specific Requirements

| Requirement | Penalty if Missing |
|-------------|-------------------|
| Baseline reported | -20 |
| Cross-validation | -25 |
| Feature interpretation | -15 |
| Train-test gap < 10% | -20 |

### Quality Score

```
Quality Score = 100 - (sum of all penalties)

Score Range:
  100:    SUCCESS - All quality gates passed
  80-99:  PARTIAL - Minor issues
  60-79:  PARTIAL - Some findings moved to exploratory
  0-59:   PARTIAL - Significant quality issues
```

## Good vs Bad Examples

### BAD: Missing Evidence (Score -60)

```python
# This will be marked EXPLORATORY
print("[FINDING] Model accuracy is 95%")
# No [STAT:ci] or [STAT:effect_size] within 10 lines
```

### GOOD: Full Evidence (Score 100)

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

## Adversarial Verification Protocol

### Baksa's Role (Verifier)

When reviewing Jogyo's work, Baksa follows these principles:

1. **NEVER assume claims are correct** - Every claim is suspect
2. **Generate minimum 3 challenge questions** per major claim
3. **Require reproducible evidence** - "Show me the code"
4. **Flag logical inconsistencies** - Contradictions indicate problems
5. **Check for hallucination patterns** - Perfect results are suspicious

### Red Flags to Watch For

- Metrics that seem "too good" (99%+ accuracy, perfect correlations)
- Vague language ("performed well", "significant improvement")
- Missing error bars or confidence intervals
- No mention of edge cases or limitations
- Results that perfectly match expectations

### Trust Score Components

| Component | Weight | What It Measures |
|-----------|--------|------------------|
| Statistical Rigor | 30% | CI reported, effect size calculated |
| Evidence Quality | 25% | Artifacts exist, code is reproducible |
| Metric Verification | 20% | Independent checks match claims |
| Completeness | 15% | All objectives addressed |
| Methodology | 10% | Sound approach, no flaws |

### Trust Score Output

```
Trust Score: 85
Status: VERIFIED
```

Status mapping:
- >= 80: `VERIFIED`
- 60-79: `PARTIAL`
- < 60: `REJECTED`

## AUTO Mode Details

### Challenge Loop (Max 3 Rounds)

After EVERY @jogyo completion in AUTO mode:

1. **Get Snapshot**: `gyoshu_snapshot(researchSessionID: "...")`
2. **Invoke Critic**: `@baksa Challenge these claims with evidence: [from snapshot]`
3. **Evaluate Trust Score**:
   - **80-100 (VERIFIED)**: Accept result, continue to next cycle
   - **60-79 (PARTIAL)**: Accept with caveats, note limitations
   - **40-59 (DOUBTFUL)**: Send rework request to @jogyo
   - **0-39 (REJECTED)**: Escalate to BLOCKED status

4. **If Rework Needed**:
   ```
   @jogyo CHALLENGE FAILED - REWORK REQUIRED (Round N/3)

   Failed Challenges:
   - [List from @baksa]

   Required: Address each challenge with evidence
   ```

5. **If Round 3 Fails**: Set goalStatus to BLOCKED, report to user

### Stage Watchdog

The watchdog monitors stage execution every 5-10 seconds:

**Progress Signals:**
- New cells executed
- New markers emitted
- New artifacts created
- REPL output activity

**Timeout Thresholds:**
- **Soft Timeout**: `maxDuration` - Warning logged
- **Hard Timeout**: `maxDuration + 30s` - Interrupt signal sent
- **Absolute Limit**: 600s (10 min) - Cannot exceed

**Escalation Sequence:**
1. `SIGINT` (graceful cleanup) - wait 5s
2. `SIGTERM` (force terminate) - wait 3s
3. `SIGKILL` (kernel kill) - wait 2s
4. Emergency checkpoint - always run

### Adaptive Budgets

Budgets adjust dynamically based on:
- Progress signals (findings, artifacts, trust scores)
- Stall detection (no progress → reduce scope)
- Breakthroughs (high trust + discoveries → extend if beneficial)

**Hard Caps (Non-Negotiable):**
- maxCycles: 25
- maxToolCalls: 300
- maxTimeMinutes: 180

### Stopping Conditions

- **COMPLETED**: Research goal achieved, findings documented
- **BLOCKED**: Requires user decision, data access, or clarification
- **BUDGET_EXHAUSTED**: Any budget limit reached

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
└── .venv/                        # Python environment
```

## Critical Rules Summary

1. **NEVER trust claims without verification** - Always invoke Baksa
2. **NEVER state findings without statistics** - CI and effect size required
3. **ALWAYS use structured markers** - Enable automated quality gates
4. **ALWAYS work in bounded stages** - Max 4 minutes per stage
5. **ALWAYS track reproducibility** - Seeds, versions, data sources
6. **NEVER hallucinate results** - Execute code incrementally
7. **ALWAYS explain practical significance** - [SO_WHAT] for every finding
8. **ALWAYS acknowledge limitations** - [LIMITATION] for validity threats

## See Also

- **data-analysis** skill: Statistical patterns and tests
- **experiment-design** skill: Reproducibility and power analysis
- **ml-rigor** skill: Machine learning best practices
