# Hook Test Scenarios

This document contains test cases for validating My-Jogyo Claude Code hooks.

## Test Suite 1: Keyword Detection

### Test 1.1: /gyoshu Command

**Input:**
```
/gyoshu Analyze customer retention patterns
```

**Expected:**
- Hook: `keyword-detector.mjs`
- Metadata: `{ researchMode: true, autoMode: false }`
- Prompt enhanced with research context

**Validation:**
```javascript
assert(context.metadata.researchMode === true)
assert(context.metadata.autoMode === false)
assert(context.userPrompt.includes('[RESEARCH MODE ACTIVATED]'))
```

### Test 1.2: /gyoshu-auto Command

**Input:**
```
/gyoshu-auto Goal: 90% classification accuracy
```

**Expected:**
- Hook: `keyword-detector.mjs`
- Metadata: `{ researchMode: true, autoMode: true, researchGoal: "90% classification accuracy" }`
- AUTO mode activation

**Validation:**
```javascript
assert(context.metadata.autoMode === true)
assert(context.metadata.researchGoal === "90% classification accuracy")
```

### Test 1.3: Natural Language Trigger

**Input:**
```
I want to test the hypothesis that price correlates with sales
```

**Expected:**
- Hook: `keyword-detector.mjs`
- Triggered by keyword: "hypothesis"
- Research mode activated

**Validation:**
```javascript
assert(context.metadata.researchMode === true)
```

### Test 1.4: No Trigger

**Input:**
```
What's the weather today?
```

**Expected:**
- Hook: `keyword-detector.mjs`
- No modification (returns null)

**Validation:**
```javascript
assert(result === null)
```

## Test Suite 2: Marker Validation - Quality Gates

### Test 2.1: Valid Finding (Passes)

**Python Output:**
```python
[STAT:estimate] mean_diff = 12.5
[STAT:ci] 95% CI [10.2, 14.8]
[STAT:effect_size] Cohen's d = 0.82 (large)
[STAT:p_value] p < 0.001

[FINDING] Retained customers have longer tenure (d=0.82, p<0.001)
```

**Expected:**
- Hook: `marker-validator.mjs`
- Quality Score: 100/100
- Status: SUCCESS
- Violations: []

**Validation:**
```javascript
assert(metadata.qualityScore === 100)
assert(metadata.validationPassed === true)
assert(metadata.violations.length === 0)
```

### Test 2.2: Finding Without CI (Fails)

**Python Output:**
```python
[STAT:effect_size] Cohen's d = 0.82

[FINDING] Model accuracy is high
```

**Expected:**
- Hook: `marker-validator.mjs`
- Quality Score: 70/100 (missing CI: -30)
- Status: PARTIAL
- Violations: 1 (FINDING_NO_CI)

**Validation:**
```javascript
assert(metadata.qualityScore === 70)
assert(metadata.violations.length === 1)
assert(metadata.violations[0].type === 'FINDING_NO_CI')
```

### Test 2.3: Finding Without Effect Size (Fails)

**Python Output:**
```python
[STAT:ci] 95% CI [0.85, 0.92]

[FINDING] Model performs well
```

**Expected:**
- Quality Score: 70/100 (missing effect size: -30)
- Violations: 1 (FINDING_NO_EFFECT)

**Validation:**
```javascript
assert(metadata.qualityScore === 70)
assert(metadata.violations[0].type === 'FINDING_NO_EFFECT')
```

### Test 2.4: Finding Missing Both (Fails)

**Python Output:**
```python
[FINDING] Results show improvement
```

**Expected:**
- Quality Score: 40/100 (missing CI: -30, missing effect: -30)
- Violations: 2

**Validation:**
```javascript
assert(metadata.qualityScore === 40)
assert(metadata.violations.length === 2)
assert(metadata.qualityStatus === 'PARTIAL - Significant Quality Issues')
```

### Test 2.5: Significant Without P-value (Fails)

**Python Output:**
```python
The difference is statistically significant.
```

**Expected:**
- Quality Score: 70/100 (-30 for missing p-value)
- Violations: 1 (SIGNIFICANT_NO_PVALUE)

**Validation:**
```javascript
assert(metadata.violations[0].type === 'SIGNIFICANT_NO_PVALUE')
```

### Test 2.6: ML Without Baseline (Fails)

**Python Output:**
```python
[METRIC:accuracy] 0.92
[METRIC:cv_accuracy_mean] 0.90
```

**Expected:**
- Quality Score: 80/100 (-20 for missing baseline)
- Violations: 1 (ML_NO_BASELINE)

**Validation:**
```javascript
assert(metadata.violations[0].type === 'ML_NO_BASELINE')
```

### Test 2.7: ML Without Cross-Validation (Fails)

**Python Output:**
```python
[METRIC:baseline_accuracy] 0.65
[METRIC:accuracy] 0.92
```

**Expected:**
- Quality Score: 75/100 (-25 for missing CV)
- Violations: 1 (ML_NO_CV)

**Validation:**
```javascript
assert(metadata.violations[0].type === 'ML_NO_CV')
```

### Test 2.8: Perfect ML Output (Passes)

**Python Output:**
```python
[METRIC:baseline_accuracy] 0.65
[METRIC:cv_accuracy_mean] 0.90
[METRIC:cv_accuracy_std] 0.03

[STAT:ci] 95% CI [0.87, 0.93]
[STAT:effect_size] Improvement: +25% over baseline

[FINDING] Model achieves 90% accuracy (95% CI [0.87, 0.93])
```

**Expected:**
- Quality Score: 100/100
- All gates passed

**Validation:**
```javascript
assert(metadata.qualityScore === 100)
assert(metadata.validationPassed === true)
```

## Test Suite 3: Python Output Capture

### Test 3.1: Marker Extraction

**Python Output:**
```python
[OBJECTIVE] Test correlation
[HYPOTHESIS] H0: r=0; H1: r>0
[STAT:ci] 95% CI [0.4, 0.6]
[FINDING] Positive correlation found
```

**Expected:**
- Hook: `python-output-capture.mjs`
- Markers detected: 4
- Marker types: [OBJECTIVE, HYPOTHESIS, STAT_CI, FINDING]

**Validation:**
```javascript
assert(metadata.markers.length === 4)
assert(metadata.markers[0].type === 'OBJECTIVE')
assert(metadata.hasFindings === true)
assert(metadata.hasEvidence === true)
```

### Test 3.2: Stage Markers

**Python Output:**
```python
[STAGE:begin:id=S01_load_data]
...
[STAGE:end:id=S01_load_data:duration=120s]
```

**Expected:**
- Markers detected: 2
- Stage tracking enabled

**Validation:**
```javascript
assert(metadata.markers.some(m => m.type === 'STAGE_BEGIN'))
assert(metadata.markers.some(m => m.type === 'STAGE_END'))
```

## Test Suite 4: Research Continuation

### Test 4.1: Interactive Mode - Incomplete Work

**Context:**
- Mode: Interactive (autoMode: false)
- Session: Active with 2 incomplete stages

**Expected:**
- Hook: `research-continuation.mjs`
- Returns reminder message
- Does NOT force continuation (preventStop: false)

**Validation:**
```javascript
assert(result.continuePrompt.includes('[RESEARCH REMINDER]'))
assert(result.preventStop === false)
```

### Test 4.2: AUTO Mode - Continue

**Context:**
- Mode: AUTO (autoMode: true)
- Cycles: 3/10
- Tool calls: 15/100
- No terminal tag

**Expected:**
- Returns continuation prompt
- Forces continuation (preventStop: true)

**Validation:**
```javascript
assert(result.continuePrompt.includes('[AUTO-CONTINUATION]'))
assert(result.continuePrompt.includes('Cycle 3/10'))
assert(result.preventStop === true)
```

### Test 4.3: AUTO Mode - Budget Exhausted

**Context:**
- Mode: AUTO
- Cycles: 10/10 (limit reached)

**Expected:**
- Returns budget exhausted message
- Includes promise tag
- Allows stop (preventStop: false)

**Validation:**
```javascript
assert(result.continuePrompt.includes('BUDGET_EXHAUSTED'))
assert(result.continuePrompt.includes('[PROMISE:GYOSHU_AUTO_BUDGET_EXHAUSTED]'))
assert(result.preventStop === false)
```

### Test 4.4: AUTO Mode - Goal Complete

**Context:**
- Mode: AUTO
- Output contains: [PROMISE:GYOSHU_AUTO_COMPLETE]

**Expected:**
- Returns null (allow stop)
- Terminal tag detected

**Validation:**
```javascript
assert(result === null)
```

## Test Suite 5: Session Cleanup

### Test 5.1: Kill Active Process

**Setup:**
- Create session with Python bridge (PID: 12345)
- Create socket file

**Expected:**
- Hook: `session-cleanup.mjs`
- Process killed (SIGTERM → SIGKILL if needed)
- Socket removed
- Meta file removed

**Validation:**
```bash
assert(!isProcessAlive(12345))
assert(!fs.existsSync(socketPath))
assert(!fs.existsSync(metaPath))
```

### Test 5.2: Clean Stale Locks

**Setup:**
- Create lock file with mtime > 1 hour ago

**Expected:**
- Lock file removed

**Validation:**
```bash
assert(!fs.existsSync(lockPath))
```

### Test 5.3: Multiple Sessions

**Setup:**
- 3 active sessions with bridges

**Expected:**
- All 3 processes killed
- All sockets removed
- All meta files removed

**Validation:**
```bash
assert(getAllSessions().length === 0)
```

## Test Suite 6: Integration Tests

### Test 6.1: Complete AUTO Mode Workflow

**Steps:**
1. User: `/gyoshu-auto Goal: 85% accuracy`
2. keyword-detector activates AUTO mode
3. Claude executes stages S01-S05
4. python-output-capture records all outputs
5. marker-validator validates all quality gates
6. research-continuation auto-continues 5 times
7. Goal achieved, COMPLETE tag emitted
8. research-continuation allows stop
9. session-cleanup removes all resources

**Expected:**
- All hooks executed in sequence
- Quality score: 100/100
- Goal achieved
- Clean exit

### Test 6.2: Quality Failure Recovery

**Steps:**
1. Claude executes stage with missing evidence
2. marker-validator detects violations (score: 40)
3. User sees warning message
4. Claude fixes issues in next attempt
5. marker-validator passes (score: 100)

**Expected:**
- First attempt: Quality violations detected
- Second attempt: All gates passed

### Test 6.3: Budget Limit Enforcement

**Steps:**
1. AUTO mode starts
2. Executes 10 cycles (max limit)
3. research-continuation detects budget exhausted
4. Emits BUDGET_EXHAUSTED tag
5. Stops gracefully

**Expected:**
- Exactly 10 cycles executed
- No 11th cycle
- Clean stop with explanation

## Running Tests

### Manual Testing

```bash
# 1. Enable debug mode
export GYOSHU_DEBUG=1

# 2. Test keyword detection
echo '/gyoshu Test hypothesis' | node test-keyword-detector.mjs

# 3. Test marker validation
cat test-output.txt | node test-marker-validator.mjs

# 4. Test quality gates
python test-quality-gates.py
```

### Automated Testing

```bash
# Run all hook tests
npm test -- src/hooks/

# Run specific test suite
npm test -- src/hooks/marker-validator.test.mjs

# Run with coverage
npm test -- --coverage src/hooks/
```

### Integration Testing

```bash
# Start Claude Code with hooks enabled
claude-code --hooks-enabled --hooks-dir ./src/hooks

# Execute test scenario
/gyoshu-auto Goal: Test all hooks

# Verify outputs
cat .gyoshu/runtime/*/logs/hooks.log
```

## Expected Outputs

### Successful Run (All Hooks Working)

```
[keyword-detector] Research mode detected
[keyword-detector] AUTO mode: true
[output-capture] Detected 12 markers
[output-capture] Captured to notebook
[marker-validator] All quality gates passed (100/100)
[research-continuation] Auto-continuing research
[research-continuation] Cycle: 5/10
[session-cleanup] Starting cleanup...
[session-cleanup] Killing bridge process 12345
[session-cleanup] Removed socket: gyoshu.sock
[session-cleanup] Cleanup completed successfully
```

### Quality Validation Failure

```
[marker-validator] Quality violations detected:
  - [FINDING] at line 42 missing [STAT:ci] (-30 points)
  - [FINDING] at line 42 missing [STAT:effect_size] (-30 points)
[marker-validator] Quality score: 40/100 (PARTIAL - Significant Quality Issues)

======================================================================
QUALITY VALIDATION REPORT
======================================================================

Quality Score: 40/100
Status: PARTIAL - Significant Quality Issues

Violations:

FINDING_NO_CI (-30 points each):
  - Line 42: [FINDING] at line 42 missing [STAT:ci] within 10 lines before

FINDING_NO_EFFECT (-30 points each):
  - Line 42: [FINDING] at line 42 missing [STAT:effect_size] within 10 lines before

Recommendations:

- Add [STAT:ci] and [STAT:effect_size] BEFORE each [FINDING]

See CLAUDE.md for marker taxonomy and quality gates.
======================================================================
```

## Success Criteria

- All 6 test suites pass
- Quality score calculation accurate
- AUTO mode loops correctly
- Cleanup complete on exit
- No zombie processes
- No orphaned files
