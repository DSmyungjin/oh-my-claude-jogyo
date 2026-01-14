# Quick Start Guide - My-Jogyo Hooks

Get started with My-Jogyo research automation hooks in 5 minutes.

## Installation

### Option 1: Use in Place (Recommended)

```bash
cd /Users/kimmyungjin/MacLab/rust_project/My-Jogyo

# Hooks are already at: claude-code-port/src/hooks/
# Just point Claude Code to this directory
```

### Option 2: Copy to Claude Global Hooks

```bash
# Copy to global hooks directory
mkdir -p ~/.claude/hooks
cp -r claude-code-port/src/hooks ~/.claude/hooks/my-jogyo

# Verify installation
ls ~/.claude/hooks/my-jogyo/
# Should see: hooks.json, *.mjs files, README.md
```

## Configuration

### Enable Hooks in Claude Code

Add to your Claude Code settings:

```json
{
  "hooks": {
    "enabled": true,
    "directories": [
      "/Users/kimmyungjin/MacLab/rust_project/My-Jogyo/claude-code-port/src/hooks"
    ]
  }
}
```

### Verify Hooks Loaded

Start Claude Code and check for hook logs:

```bash
# Enable debug logging
export GYOSHU_DEBUG=1

# Hooks will log on startup
# Look for: [keyword-detector], [output-capture], etc.
```

## Basic Usage

### 1. Start Interactive Research

```
You: /gyoshu Analyze customer churn patterns

Claude: [Research mode activated - working on analysis...]
```

**What Happens:**
- `keyword-detector.mjs` activates research mode
- Context injected with marker taxonomy
- Python outputs auto-captured to notebook
- Quality gates enforced

### 2. Start Autonomous Research

```
You: /gyoshu-auto Goal: Predict churn with 85% accuracy

Claude: [AUTO mode activated - starting research...]
[Cycle 1/10] Loading data...
[Cycle 2/10] Exploratory analysis...
[Cycle 3/10] Building model...
...
[Cycle 5/10] Goal achieved! 87% accuracy
[PROMISE:GYOSHU_AUTO_COMPLETE]
```

**What Happens:**
- AUTO mode runs without user input
- Continues until goal met or budget exhausted
- Emits promise tag on completion
- Quality validated at each step

### 3. Natural Language Trigger

```
You: I want to test the hypothesis that price correlates with sales volume

Claude: [Research mode detected - setting up analysis...]
```

**What Happens:**
- Keyword "hypothesis" triggers research mode
- Same workflow as /gyoshu

## Verify It's Working

### Check 1: Research Mode Activation

**Try this:**
```
/gyoshu Test keyword detection
```

**Expected in logs:**
```
[keyword-detector] Research mode detected
[keyword-detector] AUTO mode: false
```

### Check 2: Marker Detection

**Execute Python:**
```python
python_repl(code="""
print('[OBJECTIVE] Test marker detection')
print('[STAT:ci] 95% CI [0.4, 0.6]')
print('[FINDING] Markers working')
""")
```

**Expected in logs:**
```
[output-capture] Detected 3 markers
  - OBJECTIVE: Test marker detection
  - STAT_CI: 95% CI [0.4, 0.6]
  - FINDING: Markers working
[marker-validator] Quality violations detected:
  - [FINDING] at line 3 missing [STAT:effect_size] (-30 points)
[marker-validator] Quality score: 70/100 (PARTIAL)
```

### Check 3: Quality Validation

**Good example:**
```python
print('[STAT:ci] 95% CI [0.8, 0.9]')
print('[STAT:effect_size] Cohen\'s d = 0.75')
print('[FINDING] Significant effect detected')
```

**Expected:**
```
[marker-validator] All quality gates passed (100/100)
```

**Bad example:**
```python
print('[FINDING] Result is significant')
```

**Expected:**
```
[marker-validator] Quality violations detected:
  - [FINDING] missing [STAT:ci] (-30 points)
  - [FINDING] missing [STAT:effect_size] (-30 points)
[marker-validator] Quality score: 40/100
```

## Common Issues

### Issue 1: Hooks Not Loading

**Symptom:** No hook logs appear

**Fix:**
```bash
# 1. Check hooks directory path
ls /Users/kimmyungjin/MacLab/rust_project/My-Jogyo/claude-code-port/src/hooks/hooks.json

# 2. Verify JSON is valid
node -e "JSON.parse(require('fs').readFileSync('src/hooks/hooks.json'))"

# 3. Check Claude Code settings
cat ~/.claude/settings.json | grep -A5 hooks

# 4. Restart Claude Code
```

### Issue 2: Research Mode Not Activating

**Symptom:** /gyoshu command ignored

**Fix:**
```bash
# 1. Check keyword-detector is enabled
cat src/hooks/hooks.json | grep -A5 ResearchKeywordDetector

# 2. Verify hook priority
# Should be 100 (runs early)

# 3. Try alternative keywords
/analyze
/research
hypothesis testing
```

### Issue 3: Quality Validation Too Strict

**Symptom:** Too many violations, low scores

**Fix:**
```json
// Edit hooks.json
{
  "settings": {
    "validation_thresholds": {
      "finding_proximity_lines": 15,  // Increase from 10
      "trust_score_verified": 70      // Lower from 80
    }
  }
}
```

### Issue 4: AUTO Mode Not Continuing

**Symptom:** Stops after one cycle

**Fix:**
```json
// Edit hooks.json
{
  "settings": {
    "research_mode": {
      "auto_continuation": true,  // Must be true
      "max_auto_cycles": 10
    }
  }
}
```

## Advanced Usage

### Custom Keywords

Edit `keyword-detector.mjs`:

```javascript
const RESEARCH_KEYWORDS = [
  '/gyoshu',
  '/analyze',
  '/research',
  '/experiment',     // Add custom keywords
  '/hypothesis',
  'causal analysis'
];
```

### Adjust Quality Penalties

Edit `marker-validator.mjs`:

```javascript
const PENALTIES = {
  FINDING_NO_CI: -20,        // Reduce from -30
  FINDING_NO_EFFECT: -20,    // Reduce from -30
  SIGNIFICANT_NO_PVALUE: -15,
  ML_NO_BASELINE: -10,
  ML_NO_CV: -15
};
```

### Disable Specific Hooks

Edit `hooks.json`:

```json
{
  "hooks": [
    {
      "name": "MarkerValidator",
      "enabled": false  // Disable validation
    }
  ]
}
```

## Next Steps

1. **Read Full Documentation**
   - `README.md` - Complete hook reference
   - `INTEGRATION_EXAMPLE.md` - See hooks in action
   - `TEST_SCENARIOS.md` - Validation test cases

2. **Try Example Workflows**
   ```
   /gyoshu Analyze Iris dataset for species classification
   /gyoshu-auto Goal: 95% accuracy on Titanic survival prediction
   ```

3. **Customize for Your Workflow**
   - Add project-specific keywords
   - Adjust quality thresholds
   - Create custom validation rules

4. **Integrate with MCP Server**
   - See `../mcp-server/` for tool implementations
   - Connect hooks with python_repl, notebook_write tools

## Resources

- **Hook Logs**: stderr (use `export GYOSHU_DEBUG=1`)
- **Configuration**: `src/hooks/hooks.json`
- **Notebooks**: `notebooks/*.ipynb` (auto-generated)
- **Reports**: `reports/*/report.md`
- **State**: `.gyoshu/state/*.json`

## Support

**Common Questions:**

Q: Do I need to restart Claude Code after changing hooks?
A: Yes, hooks are loaded on startup.

Q: Can I use hooks without MCP server?
A: Yes, but auto-capture to notebook requires MCP tools.

Q: Are hooks compatible with other Claude Code plugins?
A: Yes, hooks use standard metadata propagation.

Q: Can I disable AUTO mode?
A: Yes, set `auto_continuation: false` in hooks.json.

## Quick Reference

**Commands:**
- `/gyoshu <goal>` - Interactive research
- `/gyoshu-auto <goal>` - Autonomous research

**Quality Gates:**
- [FINDING] needs [STAT:ci] + [STAT:effect_size]
- "Significant" needs p-value
- ML needs baseline + cross-validation

**Promise Tags:**
- `[PROMISE:GYOSHU_AUTO_COMPLETE]` - Goal achieved
- `[PROMISE:GYOSHU_AUTO_BLOCKED]` - Need user input
- `[PROMISE:GYOSHU_AUTO_BUDGET_EXHAUSTED]` - Limits hit

**Logs:**
```
[keyword-detector] - Research mode activation
[output-capture]   - Marker detection
[marker-validator] - Quality validation
[research-continuation] - AUTO mode control
[session-cleanup]  - Resource cleanup
```

---

**You're ready!** Try: `/gyoshu Analyze a dataset and see the hooks in action`
