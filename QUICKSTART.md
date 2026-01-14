# Quick Start Guide

## Installation

```bash
cd /Users/kimmyungjin/MacLab/rust_project/My-Jogyo/claude-code-port
npm install
npm run build
```

## Test the Server

```bash
# Run the test script
node test-server.js
```

Expected output:
```
Testing Python execution...
...
✓ Test completed successfully!
```

## Configure Claude Code

### Option 1: Direct Path

Edit your Claude Code MCP configuration (`~/.config/claude/config.json` or similar):

```json
{
  "mcpServers": {
    "jogyo": {
      "command": "node",
      "args": [
        "/Users/kimmyungjin/MacLab/rust_project/My-Jogyo/claude-code-port/dist/index.js"
      ],
      "env": {
        "GYOSHU_PROJECT_ROOT": "/Users/kimmyungjin/MacLab/rust_project/My-Jogyo"
      }
    }
  }
}
```

### Option 2: Using npm link (After publishing)

```bash
cd /Users/kimmyungjin/MacLab/rust_project/My-Jogyo/claude-code-port
npm link

# Then in config:
{
  "mcpServers": {
    "jogyo": {
      "command": "jogyo-mcp-server"
    }
  }
}
```

## Example Usage

Once configured, you can use the `python_repl` tool in Claude Code:

```
Use the python_repl tool to execute this Python code:

import pandas as pd
import numpy as np

print("[OBJECTIVE] Demonstrate marker parsing")
print("[DATA] Creating sample dataset")

# Create sample data
np.random.seed(42)
df = pd.DataFrame({
    'A': np.random.randn(100),
    'B': np.random.randn(100)
})

print(f"[SHAPE] Dataset: {df.shape}")
print(f"[STAT:mean] A mean: {df['A'].mean():.4f}")
print(f"[STAT:mean] B mean: {df['B'].mean():.4f}")

# Calculate correlation
corr = df['A'].corr(df['B'])
print(f"[CORR] A vs B: r = {corr:.4f}")

print("[FINDING] Sample data generated and profiled successfully")
```

## Verify It Works

1. **Start Claude Code** with MCP configuration
2. **Check logs** for `[jogyo-mcp-server] Started successfully`
3. **List tools** - You should see `python_repl`
4. **Execute code** - Test with a simple print statement
5. **Check markers** - Verify markers are parsed in the response

## Troubleshooting

### Server won't start

```bash
# Check if Node.js is installed
node --version  # Should be >= 20.0.0

# Check if build succeeded
ls -la dist/index.js

# Try running directly
node dist/index.js
# Should output: [jogyo-mcp-server] Started successfully
# (Then Ctrl+C to stop)
```

### Python not found

```bash
# Check Python installation
python3 --version

# If using .venv, ensure it exists
ls .venv/bin/python
```

### Markers not parsing

```bash
# Test marker parsing directly
node test-server.js

# Should show parsed markers like:
# [
#   { "type": "OBJECTIVE", "content": "..." },
#   ...
# ]
```

## What's Working

- ✓ Python code execution
- ✓ Scientific marker parsing
- ✓ Timeout management
- ✓ Virtual environment detection
- ✓ Error handling

## What's Not Yet Implemented

- ✗ Persistent Python sessions
- ✗ Variable persistence across calls
- ✗ Notebook writing
- ✗ Research management

## Next Steps

1. Test with Claude Code
2. Try marker-based research workflow
3. Report bugs or issues
4. Enhance with persistent sessions (if needed)

## Resources

- [README.md](./README.md) - Full documentation
- [IMPLEMENTATION_STATUS.md](./IMPLEMENTATION_STATUS.md) - Implementation details
- [MCP_SERVER_DESIGN.md](./docs/MCP_SERVER_DESIGN.md) - Architecture design
- [Claude Code MCP Documentation](https://docs.anthropic.com/claude-code/mcp)

## Example Research Workflow

```python
# Step 1: State objective
print("[OBJECTIVE] Analyze correlation between variables")

# Step 2: Load data
import pandas as pd
df = pd.read_csv('data.csv')
print(f"[DATA] Loaded {len(df)} rows from data.csv")
print(f"[SHAPE] {df.shape}")

# Step 3: Check data quality
missing = df.isnull().sum().sum()
print(f"[MISSING] {missing} null values")

# Step 4: Calculate statistics
from scipy.stats import pearsonr
r, p = pearsonr(df['A'], df['B'])
print(f"[STAT:estimate] r = {r:.4f}")
print(f"[STAT:p_value] p = {p:.4f}")

# Step 5: Interpret
if p < 0.05:
    print(f"[FINDING] Significant correlation detected (r={r:.4f}, p={p:.4f})")
else:
    print(f"[FINDING] No significant correlation (r={r:.4f}, p={p:.4f})")

# Step 6: Explain significance
print(f"[SO_WHAT] Variables A and B are {'related' if abs(r) > 0.3 else 'weakly related'}")
```

The markers enable Claude Code to understand the structure of your research and extract key findings automatically.

---

**Happy researching!** 🔬
