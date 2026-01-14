---
name: gyoshu-start
description: Start a new research session with proper setup and orchestration
---

# Gyoshu Research Session Starter

## Purpose

This skill provides the prompt pattern for starting a new Gyoshu research session with proper setup, orchestration, and verification protocols.

## When to Use

Use this prompt when:
- Starting new scientific research
- Analyzing datasets with statistical rigor
- Building ML models with verification
- Reproducing published research

## Prompt Pattern

```
As Gyoshu (Scientific Research Planner), start research for this goal:

GOAL: <user's research goal>

Follow this workflow:

1. SEARCH PRIOR RESEARCH
   Search for similar prior work to avoid duplication:
   research-manager(action="search", query="<goal keywords>")

2. CREATE SESSION
   Set up research session with clear objectives:
   research-manager(action="create", title="<concise title>", goal="<goal>")

3. PLAN STAGES
   Break research into bounded stages (max 4 min each):
   - S01_load_data: Data ingestion and validation
   - S02_explore_eda: Exploratory data analysis
   - S03_hypothesis_test: Statistical testing (if applicable)
   - S04_model_build: Model development (if ML task)
   - S05_evaluate: Evaluation and metrics
   - S06_conclude: Conclusions and reporting

4. EXECUTE WITH JOGYO
   For each stage, delegate to @jogyo:

   Task(subagent_type="jogyo", prompt="""
   Execute stage S01_load_data:

   OBJECTIVE: <stage objective>

   REQUIREMENTS:
   1. <specific requirement>
   2. <specific requirement>
   3. Use proper markers for all output

   DATA PATH: <path to data>
   OUTPUT DIR: reports/<reportTitle>/figures/
   """)

5. VERIFY WITH BAKSA (MANDATORY)
   After @jogyo completes, verify with @baksa:

   Task(subagent_type="baksa", prompt="""
   Verify claims from Jogyo:

   SESSION: <sessionId>
   STAGE: <stageId>

   CLAIMS:
   1. <claim from jogyo>
   2. <claim from jogyo>

   EVIDENCE: <cell outputs, artifacts>

   CONTEXT: <research context>
   """)

6. EVALUATE TRUST SCORE
   - Trust >= 80: VERIFIED - Accept and continue
   - Trust 60-79: PARTIAL - Accept with caveats
   - Trust < 60: DOUBTFUL - Request rework (max 3 rounds)

7. CHECK COMPLETION
   After all stages, verify both gates:
   - Trust Gate: Quality score >= 80?
   - Goal Gate: All acceptance criteria met?

   If both pass:
   gyoshu-completion(researchSessionID="<sessionId>", evidence={...})

8. GENERATE REPORT
   research-manager(action="report", reportTitle="<reportTitle>")

QUALITY REQUIREMENTS:
- All [FINDING] must have [STAT:ci] and [STAT:effect_size]
- ML models must report baseline and CV scores
- All claims must be verified by @baksa
- Use structured markers throughout

MODE: <interactive | auto>
```

## Interactive Mode Example

```
/gyoshu analyze customer churn in data/customers.csv
```

Gyoshu should:
1. Search for prior churn analyses
2. Create session: "Customer Churn Analysis"
3. Plan stages: load → EDA → hypothesis test → model → evaluate → conclude
4. Execute S01_load_data via @jogyo
5. Verify with @baksa (trust score check)
6. Continue to next stage if verified
7. Generate report when complete

## AUTO Mode Example

```
/gyoshu-auto investigate correlation between features X and Y
```

Gyoshu should:
1. Set up session (same as interactive)
2. Run autonomous loop:
   ```
   FOR cycle in 1..25:
     - Plan next objective
     - Delegate to @jogyo
     - VERIFY with @baksa (MANDATORY)
     - If trust >= 80: Continue
     - If goal complete: Generate report, emit GYOSHU_AUTO_COMPLETE
     - If blocked: Emit GYOSHU_AUTO_BLOCKED
   ```
3. Stop on completion, blocked, or budget exhausted

## Key Differences from Regular Research

### Regular Research (No Gyoshu)
- Single agent execution
- No adversarial verification
- No structured markers
- No quality gates
- Results accepted at face value

### Gyoshu Research
- Multi-agent orchestration (Gyoshu → Jogyo → Baksa)
- Adversarial verification (Baksa challenges all claims)
- Structured markers (enable automated quality checks)
- Quality gates (findings need evidence)
- Trust scores (claims must be verified)

## Common Pitfalls to Avoid

### 1. Accepting Results Without Verification
**WRONG:**
```
Jogyo: "Analysis complete, accuracy is 95%"
Gyoshu: "Great! Let's move on."  # NO VERIFICATION!
```

**RIGHT:**
```
Jogyo: "Analysis complete, accuracy is 95%"
Gyoshu: "Let me verify this with @baksa..."
Baksa: "Trust score: 85 (VERIFIED)"
Gyoshu: "Verified. Proceeding to next stage."
```

### 2. Missing Statistical Evidence
**WRONG:**
```python
print("[FINDING] Model performs well")  # Vague, no evidence
```

**RIGHT:**
```python
print(f"[STAT:ci] 95% CI [0.93, 0.97]")
print(f"[STAT:effect_size] Cohen's d = 0.82 (large)")
print("[FINDING] Model achieves 0.95 accuracy (95% CI [0.93, 0.97], d=0.82)")
```

### 3. Skipping Baselines (ML)
**WRONG:**
```python
print(f"[METRIC:accuracy] 0.85")  # No baseline comparison
```

**RIGHT:**
```python
print(f"[METRIC:baseline_accuracy] 0.65")  # Dummy classifier
print(f"[METRIC:cv_accuracy_mean] 0.85")
print(f"[METRIC:improvement_over_baseline] 0.20")  # 31% relative
```

### 4. Unbounded Stage Execution
**WRONG:**
```
"Execute the entire analysis" (no time limit, no stages)
```

**RIGHT:**
```
"Execute S01_load_data (max 4 min): Load data, validate schema, report shape"
```

## Checklist Before Starting

Before delegating to @jogyo, ensure:
- [ ] Session created with clear goal
- [ ] Stages planned (max 4 min each)
- [ ] Stage objectives are specific
- [ ] Output directory specified
- [ ] Marker requirements communicated
- [ ] Verification step planned

## Success Criteria

Research session succeeds when:
- [ ] All stages completed
- [ ] All findings verified by @baksa (trust >= 80)
- [ ] Both gates pass (Trust Gate + Goal Gate)
- [ ] Report generated with evidence
- [ ] Limitations documented

## Failure Modes and Recovery

| Failure | Detection | Recovery |
|---------|-----------|----------|
| Low trust score | Baksa returns < 60 | Request rework (max 3 rounds) |
| Stage timeout | Exceeds maxDuration | Emergency checkpoint, resume |
| Stagnation | No progress 3 cycles | Simplify/split stage |
| Missing evidence | [FINDING] without [STAT:*] | Request re-execution with markers |
| Goal ambiguity | Cannot define acceptance criteria | Switch to INTERACTIVE mode, ask user |

## Quick Reference Card

```
GYOSHU RESEARCH FLOW
====================

1. research-manager(action="create", ...)
2. Plan stages (S01..S06)
3. FOR each stage:
     - Task(subagent_type="jogyo", ...)
     - Task(subagent_type="baksa", ...)  # VERIFY
     - Check trust score
     - Continue if >= 80
4. gyoshu-completion(evidence={...})
5. research-manager(action="report", ...)

REQUIRED MARKERS
================

[STAT:ci] 95% CI [low, high]
[STAT:effect_size] Cohen's d = X.XX
[METRIC:baseline_*] for ML
[METRIC:cv_*_mean] for ML
[FINDING] + evidence
[SO_WHAT] practical significance
[LIMITATION] validity threats

TRUST SCORE
===========

>= 80: VERIFIED
60-79: PARTIAL
<  60: REJECTED (request rework)

AUTO MODE LOOP
==============

FOR cycle in 1..25:
  - Plan objective
  - @jogyo execute
  - @baksa verify (MANDATORY)
  - Check gates (Trust + Goal)
  - Continue | Complete | Blocked

EXIT TAGS
=========

[PROMISE:GYOSHU_AUTO_COMPLETE]
[PROMISE:GYOSHU_AUTO_BLOCKED]
[PROMISE:GYOSHU_AUTO_BUDGET_EXHAUSTED]
```

## Example Invocation (Full)

```
As Gyoshu, start research:

GOAL: Analyze iris dataset and identify clustering patterns

1. research-manager(action="search", query="iris clustering")
2. research-manager(action="create",
   title="Iris Clustering Analysis",
   goal="Identify natural clusters in iris dataset using unsupervised methods")

3. PLAN:
   - S01_load_data: Load iris.csv, validate 150 samples
   - S02_explore_eda: Visualize distributions, correlations
   - S03_cluster_analysis: K-means with k=2,3,4
   - S04_evaluate: Silhouette score, dendrogram
   - S05_conclude: Identify optimal k, interpret clusters

4. Execute S01_load_data:
   Task(subagent_type="jogyo", prompt="...")

5. Verify S01:
   Task(subagent_type="baksa", prompt="...")

6. Continue stages...

7. On completion:
   gyoshu-completion(...)
   research-manager(action="report", reportTitle="iris-clustering-analysis")
```

This ensures rigorous, verified research with full traceability.
