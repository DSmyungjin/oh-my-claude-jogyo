# Hook Integration Example

This document shows how all My-Jogyo hooks work together in a complete research workflow.

## Scenario: Customer Churn Analysis

User wants to analyze customer churn with autonomous research mode.

## Workflow Trace

### 1. User Prompt Submit

**User Input:**
```
/gyoshu-auto Goal: Predict customer churn with 85% accuracy
```

**Hook Activated: keyword-detector.mjs**

```javascript
// Detects: /gyoshu-auto
// Extracts goal: "Predict customer churn with 85% accuracy"
// Sets: metadata.researchMode = true
// Sets: metadata.autoMode = true
// Injects research context from CLAUDE.md
```

**Modified Prompt:**
```
[RESEARCH MODE ACTIVATED]

You are now in Gyoshu research mode. Follow the My-Jogyo research workflow:
1. Session Setup: Use research-manager to create a session
2. Bounded Stages: Work in 4-minute stages (S01_load, S02_explore, etc.)
3. Structured Markers: Use [OBJECTIVE], [HYPOTHESIS], [FINDING], etc.
...

/gyoshu-auto Goal: Predict customer churn with 85% accuracy
```

### 2. Claude Executes Stage S01

**Claude Action:**
```
python_repl(
  code="""
  print("[STAGE:begin:id=S01_load_data]")
  print("[OBJECTIVE] Predict customer churn with 85% accuracy")

  import pandas as pd
  df = pd.read_csv('data/churn.csv')
  print(f"[DATA] Loaded {len(df)} rows, {len(df.columns)} columns")
  print(f"[SHAPE] {df.shape}")
  print(f"[MISSING] {df.isnull().sum().sum()} total missing values")

  print("[STAGE:end:id=S01_load_data:duration=45s]")
  """,
  session_id="ses_abc123"
)
```

### 3. Post-Tool Hook Chain

#### Hook 1: python-output-capture.mjs (Priority 50)

**Execution:**
```javascript
// Detects markers:
markers = [
  { type: 'STAGE_BEGIN', value: 'S01_load_data', line: 1 },
  { type: 'OBJECTIVE', value: 'Predict customer churn...', line: 2 },
  { type: 'DATA', value: 'Loaded 10000 rows...', line: 5 },
  { type: 'SHAPE', value: '(10000, 15)', line: 6 },
  { type: 'MISSING', value: '230 total missing...', line: 7 },
  { type: 'STAGE_END', value: 'S01_load_data', line: 9 }
]

// Auto-capture to notebook
await captureToNotebook('ses_abc123', {
  code: "...",
  output: "...",
  markers: markers
})

// Returns enhanced metadata
metadata.markers = markers
metadata.hasFindings = false
metadata.hasEvidence = false
```

#### Hook 2: marker-validator.mjs (Priority 30)

**Execution:**
```javascript
// Validate quality gates
violations = validateFindings(lines)  // None found
violations += validateSignificanceClaims(lines)  // None found
violations += validateMLMetrics(lines)  // Not ML stage yet

// Calculate score
qualityScore = 100 - totalPenalty  // 100
status = 'SUCCESS'

// Returns validation metadata
metadata.validationPassed = true
metadata.qualityScore = 100
metadata.qualityStatus = 'SUCCESS'
metadata.violations = []
```

### 4. Claude Executes Stage S02

**Claude Action:**
```python
python_repl(
  code="""
  print("[STAGE:begin:id=S02_explore_eda]")
  print("[HYPOTHESIS] H0: no difference; H1: tenure predicts churn")

  from scipy.stats import ttest_ind
  import numpy as np

  churned = df[df['churn']==1]['tenure']
  retained = df[df['churn']==0]['tenure']

  t, p = ttest_ind(churned, retained)

  # Calculate effect size
  pooled_std = np.sqrt((churned.var() + retained.var()) / 2)
  cohens_d = (retained.mean() - churned.mean()) / pooled_std

  # Calculate CI
  mean_diff = retained.mean() - churned.mean()
  se = np.sqrt(churned.var()/len(churned) + retained.var()/len(retained))
  ci_low, ci_high = mean_diff - 1.96*se, mean_diff + 1.96*se

  print(f"[STAT:estimate] mean_diff = {mean_diff:.2f} months")
  print(f"[STAT:ci] 95% CI [{ci_low:.2f}, {ci_high:.2f}]")
  print(f"[STAT:effect_size] Cohen's d = {cohens_d:.2f} (large)")
  print(f"[STAT:p_value] p = {p:.4f}")

  print(f"[FINDING] Retained customers have {mean_diff:.1f} months longer tenure (d={cohens_d:.2f}, p={p:.4f})")
  print("[SO_WHAT] Early intervention crucial in first 3 months")

  print("[STAGE:end:id=S02_explore_eda:duration=180s]")
  """
)
```

### 5. Post-Tool Validation with Findings

#### python-output-capture.mjs

```javascript
// Detects markers including:
markers = [
  { type: 'HYPOTHESIS', line: 2 },
  { type: 'STAT_CI', line: 20 },
  { type: 'STAT_EFFECT', line: 21 },
  { type: 'STAT_PVALUE', line: 22 },
  { type: 'FINDING', line: 24 },
  { type: 'SO_WHAT', line: 25 }
]

metadata.hasFindings = true
metadata.hasEvidence = true
```

#### marker-validator.mjs

```javascript
// Validate FINDING at line 24
findingLine = 24
precedingLines = lines[14:24]  // 10 lines before

hasCi = precedingLines.includes('[STAT:ci]')  // ✓ Found at line 20
hasEffect = precedingLines.includes('[STAT:effect_size]')  // ✓ Found at line 21

violations = []  // No violations!

qualityScore = 100
status = 'SUCCESS'

console.error('[marker-validator] All quality gates passed (100/100)')
```

### 6. AUTO Mode Continuation

**Claude Reaches Stopping Point**

After completing stage S02, Claude attempts to stop.

**Hook Activated: research-continuation.mjs**

```javascript
// Check mode
metadata.autoMode === true  // ✓

// Check for terminal tags
hasTerminalTag = output.includes('[PROMISE:GYOSHU_AUTO_COMPLETE]')  // ✗

// Load auto-loop state
autoState = loadAutoLoopState('customer_churn_prediction')
// {
//   iteration: 2,
//   maxIterations: 10,
//   budgets: {
//     currentCycle: 2,
//     maxCycles: 10,
//     totalToolCalls: 8,
//     maxToolCalls: 100
//   },
//   nextObjective: "Build and evaluate model to achieve 85% accuracy"
// }

// Check budgets
budgetCheck = checkBudgets(autoState)
// { exceeded: false }

// Build continuation prompt
continuationPrompt = `
[AUTO-CONTINUATION] Cycle 3/10

Previous Decision: S02_COMPLETE
Trust Score: 100
Goal Status: IN_PROGRESS

Budget:
- Cycles: 2 / 10
- Tool Calls: 8 / 100

Next Objective: Build and evaluate model to achieve 85% accuracy

RULES:
1. Do NOT ask user what to do
2. Do NOT stop until: COMPLETE, BLOCKED, or BUDGET_EXHAUSTED
3. Execute next stage autonomously
4. Verify results with Baksa (trust score >= 80)
5. Emit promise tag when terminal condition reached

Continue research now.
`

return {
  continuePrompt: continuationPrompt,
  preventStop: true  // Force continuation
}
```

**Result:** Claude automatically continues to stage S03 without user input.

### 7. Research Completion

After 5 more cycles, Claude achieves 87% accuracy.

**Claude Output:**
```
[METRIC:cv_accuracy_mean] 0.87
[METRIC:cv_accuracy_std] 0.02
[METRIC:baseline_accuracy] 0.65

[FINDING] Random Forest achieves 87% accuracy (95% CI [0.85, 0.89])
[FINDING] Goal of 85% accuracy ACHIEVED

[PROMISE:GYOSHU_AUTO_COMPLETE]
```

**Hook: research-continuation.mjs**

```javascript
// Detect terminal tag
hasTerminalTag = output.includes('[PROMISE:GYOSHU_AUTO_COMPLETE]')  // ✓

console.error('[research-continuation] Terminal tag detected - stopping AUTO mode')

return null  // Allow stop
```

**Result:** AUTO mode stops, research complete.

### 8. Session End

User closes Claude Code.

**Hook Activated: session-cleanup.mjs**

```javascript
// Kill Python bridges
killAllBridges()
// [session-cleanup] Killing bridge process 12345
// [session-cleanup] Force killing 12345

// Clean up sockets
cleanupSockets()
// [session-cleanup] Removed socket: .gyoshu/runtime/abc123/gyoshu.sock

// Clean up locks
cleanupLocks()
// [session-cleanup] Removed stale lock: bridge_meta_abc123.lock

// Clean up runtime (if enabled)
if (settings.cleanup.remove_runtime_on_exit) {
  cleanupRuntimeDir()
  // [session-cleanup] Runtime directory removed
}

console.error('[session-cleanup] Cleanup completed successfully')
```

## Summary

The hooks orchestrated a complete autonomous research workflow:

1. **keyword-detector**: Activated research mode and AUTO mode
2. **python-output-capture**: Captured 8 code cells to notebook with 47 markers
3. **marker-validator**: Validated quality gates, all 100/100
4. **research-continuation**: Auto-continued 7 cycles until goal achieved
5. **session-cleanup**: Cleaned up processes on exit

**Total Execution:**
- Cycles: 7
- Tool Calls: 42
- Quality Score: 100/100
- Goal: ACHIEVED (87% > 85% target)
- Trust Score: 100 (VERIFIED)

**Result:** Complete autonomous research from goal to verified conclusion with zero user intervention.
