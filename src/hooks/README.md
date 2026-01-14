# Claude Code Hooks for My-Jogyo

This directory contains Claude Code hooks that enable research automation for the My-Jogyo scientific research system.

## Overview

These hooks implement the My-Jogyo research workflow pattern:
1. **Keyword Detection**: Automatically activate research mode
2. **Output Capture**: Auto-capture Python outputs to notebooks
3. **Quality Validation**: Enforce scientific marker standards
4. **Auto-Continuation**: Enable autonomous research loops
5. **Session Cleanup**: Clean up processes on exit

## Hook Files

### 1. hooks.json

Main configuration file defining all hooks and their settings.

**Settings:**
- `research_mode.auto_notebook_capture`: Auto-save to Jupyter notebooks (default: true)
- `research_mode.marker_validation`: Validate scientific markers (default: true)
- `research_mode.auto_continuation`: Enable AUTO mode loops (default: false)
- `research_mode.max_auto_cycles`: Maximum AUTO mode iterations (default: 10)
- `validation_thresholds.trust_score_verified`: Trust score for VERIFIED (default: 80)
- `validation_thresholds.finding_proximity_lines`: Lines to check before [FINDING] (default: 10)

### 2. keyword-detector.mjs

**Type**: UserPromptSubmit
**Priority**: 100 (high)

Detects research keywords in user prompts and injects research mode context.

**Activation Keywords:**
- `/gyoshu` - Start research mode
- `/gyoshu-auto` - Start autonomous research
- `/analyze`, `/research` - Generic research activation
- `hypothesis`, `experiment`, `EDA` - Scientific terms
- `statistical test`, `correlation`, `regression` - Analysis terms

**When Activated:**
- Injects research workflow context from CLAUDE.md
- Sets `metadata.researchMode = true`
- Detects AUTO mode if requested
- Extracts research goal if specified

### 3. python-output-capture.mjs

**Type**: PostToolUse
**Priority**: 50 (medium)
**Filter**: python_repl, bash

Automatically captures Python REPL outputs to Jupyter notebooks.

**Features:**
- Detects scientific markers in output
- Identifies quality issues (missing CI, effect size, etc.)
- Auto-captures to notebook if enabled
- Enriches metadata with marker info

**Detected Markers:**
- Research: `[OBJECTIVE]`, `[HYPOTHESIS]`, `[FINDING]`
- Statistics: `[STAT:ci]`, `[STAT:effect_size]`, `[STAT:p_value]`
- Workflow: `[STAGE:begin]`, `[STAGE:end]`, `[CHECKPOINT]`
- Artifacts: `[PLOT]`, `[ARTIFACT]`, `[TABLE]`

### 4. marker-validator.mjs

**Type**: PostToolUse
**Priority**: 30 (low - runs after capture)
**Filter**: python_repl

Validates scientific markers and enforces quality gates.

**Quality Rules:**
1. Every `[FINDING]` must have `[STAT:ci]` within 10 lines before (-30 points)
2. Every `[FINDING]` must have `[STAT:effect_size]` within 10 lines before (-30 points)
3. "Significant" claims must have nearby p-value (-30 points)
4. Correlation claims must have r-value (-20 points)
5. ML metrics must include baseline (-20 points)
6. ML metrics must include cross-validation (-25 points)

**Quality Scores:**
- 100: SUCCESS - All gates passed
- 80-99: PARTIAL - Minor issues
- 60-79: PARTIAL - Some findings exploratory
- 0-59: PARTIAL - Significant quality issues

### 5. research-continuation.mjs

**Type**: Stop
**Priority**: 100 (high)

Reminds about incomplete research and auto-continues in AUTO mode.

**Interactive Mode:**
- Detects incomplete stages
- Shows reminder message
- Does NOT force continuation (user control)

**AUTO Mode:**
- Checks for terminal promise tags
- Enforces budget limits (cycles, tool calls)
- Auto-generates continuation prompt
- Forces continuation until terminal condition

**Terminal Conditions:**
- `[PROMISE:GYOSHU_AUTO_COMPLETE]` - Goal achieved
- `[PROMISE:GYOSHU_AUTO_BLOCKED]` - Stuck, need user input
- `[PROMISE:GYOSHU_AUTO_BUDGET_EXHAUSTED]` - Budget limits hit

### 6. session-cleanup.mjs

**Type**: SessionEnd
**Priority**: 100 (high)

Cleans up Python bridge processes and temporary files on session end.

**Cleanup Actions:**
1. Kill all Python bridge processes (SIGTERM, then SIGKILL)
2. Remove socket files (*.sock)
3. Clean up stale lock files (>1 hour old)
4. Optionally remove runtime directory

**Safety:**
- Only kills processes owned by current session
- Validates socket files before deletion
- Fail-safe: errors don't crash session end

## Usage

### Installation

1. Copy hooks to Claude Code hooks directory:
```bash
cp -r claude-code-port/src/hooks ~/.claude/hooks/my-jogyo/
```

2. Enable in Claude Code settings:
```json
{
  "hooks": {
    "enabled": true,
    "directories": [
      "~/.claude/hooks/my-jogyo"
    ]
  }
}
```

### Research Mode Activation

**Interactive Research:**
```
/gyoshu Analyze customer churn patterns
```

**Autonomous Research:**
```
/gyoshu-auto Goal: Predict churn with 85% accuracy
```

**Natural Language:**
```
I want to test the hypothesis that tenure reduces churn
```

### Quality Enforcement

**Good Example (Passes Validation):**
```python
# Statistical evidence BEFORE finding
print(f"[STAT:estimate] mean_diff = 12.5 months")
print(f"[STAT:ci] 95% CI [10.2, 14.8]")
print(f"[STAT:effect_size] Cohen's d = 0.82 (large)")
print(f"[STAT:p_value] p < 0.001")

# NOW state the finding
print("[FINDING] Retained customers have 12.5 months longer tenure (d=0.82, p<0.001)")
print("[SO_WHAT] Early intervention crucial in first 3 months")
```

**Bad Example (Fails Validation):**
```python
# No statistical evidence
print("[FINDING] Model accuracy is 95%")  # -60 points (no CI, no effect size)
```

### AUTO Mode Workflow

```
User: /gyoshu-auto Goal: 90% classification accuracy

[Hook activates AUTO mode]

Cycle 1: Load data → Execute → Verify
Cycle 2: EDA → Execute → Verify
Cycle 3: Feature engineering → Execute → Verify
Cycle 4: Model training → Execute → Verify
...
Cycle N: Goal achieved → [PROMISE:GYOSHU_AUTO_COMPLETE]

[Hook stops AUTO mode]
```

## Configuration

### Enable/Disable Hooks

Edit `hooks.json`:
```json
{
  "hooks": [
    {
      "name": "ResearchKeywordDetector",
      "enabled": true  // Set to false to disable
    }
  ]
}
```

### Adjust Validation Thresholds

```json
{
  "settings": {
    "validation_thresholds": {
      "trust_score_verified": 80,  // Lower for more lenient
      "finding_proximity_lines": 10  // Increase search range
    }
  }
}
```

### AUTO Mode Limits

```json
{
  "settings": {
    "research_mode": {
      "max_auto_cycles": 10,  // Max iterations
      "stage_timeout_minutes": 4  // Max per stage
    }
  }
}
```

## Integration with My-Jogyo

These hooks work with My-Jogyo MCP tools:

1. **python_repl** - Execute Python with persistent state
   - Hook captures output automatically
   - Validates markers on each execution

2. **notebook_write** - Write to Jupyter notebooks
   - Hook triggers this tool automatically
   - Preserves cell structure and metadata

3. **research_manage** - Manage research sessions
   - Hook tracks session state
   - Enforces workflow progression

## Debugging

Enable debug logging:

```bash
export GYOSHU_DEBUG=1
```

Hook logs go to stderr:
```
[keyword-detector] Research mode detected
[output-capture] Detected 5 markers
[marker-validator] Quality violations detected:
  - [FINDING] at line 42 missing [STAT:ci] (-30 points)
[research-continuation] Auto-continuing research
[session-cleanup] Starting cleanup...
```

## Reference

- **Pattern**: oh-my-claude-sisyphus (https://github.com/Yeachan-Heo/oh-my-claude-sisyphus)
- **Theory**: docs/theory/FRAMEWORK_METHODS.md
- **Markers**: claude-code-port/CLAUDE.md
- **Tools**: claude-code-port/docs/MCP_SERVER_DESIGN.md

## License

MIT - Same as My-Jogyo parent project
