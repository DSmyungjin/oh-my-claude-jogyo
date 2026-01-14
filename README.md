# My-Jogyo MCP Server

MCP (Model Context Protocol) server for My-Jogyo scientific research automation - Claude Code integration.

## Overview

This MCP server exposes Python REPL capabilities with scientific marker parsing to Claude Code, enabling structured research workflows with automatic output categorization.

## Features

- **Python REPL Execution**: Run Python code with structured output
- **Scientific Markers**: Parse and categorize research output using markers like `[OBJECTIVE]`, `[FINDING]`, `[STAT:ci]`, etc.
- **Session Management**: Persistent variables across executions (future enhancement)
- **Virtual Environment Support**: Automatically detects and uses `.venv/` if available

## Installation

```bash
npm install
npm run build
```

## Usage

### As a standalone server

```bash
npm start
```

### With Claude Code

Add to your MCP server configuration:

```json
{
  "mcpServers": {
    "jogyo": {
      "command": "node",
      "args": ["/path/to/My-Jogyo/claude-code-port/dist/index.js"]
    }
  }
}
```

Or use npx (after publishing):

```json
{
  "mcpServers": {
    "jogyo": {
      "command": "npx",
      "args": ["jogyo-mcp-server"]
    }
  }
}
```

## Tools

### python_repl

Execute Python code with scientific marker parsing.

**Parameters:**
- `action` (required): Action to perform
  - `execute`: Run Python code
  - `reset`: Clear namespace (placeholder in simplified mode)
  - `get_state`: Show variables (placeholder in simplified mode)
- `sessionId` (required): Unique session identifier
- `code`: Python code to execute (required for `execute` action)
- `executionLabel`: Human-readable label for the execution
- `executionTimeoutMs`: Timeout in milliseconds (default: 300000 = 5 minutes)
- `projectDir`: Project directory with `.venv/` (defaults to cwd)

**Example:**

```typescript
// Execute Python with markers
const result = await python_repl({
  action: "execute",
  sessionId: "research-001",
  code: `
import pandas as pd
df = pd.read_csv('data.csv')
print(f"[DATA] Loaded {len(df)} rows")
print(f"[SHAPE] {df.shape}")
print(f"[FINDING] Dataset is ready for analysis")
  `
});
```

**Response:**

```json
{
  "success": true,
  "stdout": "[DATA] Loaded 10000 rows\n[SHAPE] (10000, 15)\n[FINDING] Dataset is ready for analysis\n",
  "stderr": "",
  "markers": [
    {
      "type": "DATA",
      "content": "Loaded 10000 rows",
      "lineNumber": 1,
      "valid": true
    },
    {
      "type": "SHAPE",
      "content": "(10000, 15)",
      "lineNumber": 2,
      "valid": true
    },
    {
      "type": "FINDING",
      "content": "Dataset is ready for analysis",
      "lineNumber": 3,
      "valid": true
    }
  ],
  "timing": {
    "startedAt": "2025-01-14T10:30:00.000Z",
    "durationMs": 1234
  }
}
```

## Scientific Markers

The server parses structured markers from Python output to enable categorized research tracking:

### Core Categories

| Category | Markers | Description |
|----------|---------|-------------|
| **Research Process** | `OBJECTIVE`, `HYPOTHESIS`, `EXPERIMENT`, `OBSERVATION`, `ANALYSIS`, `CONCLUSION` | Scientific method steps |
| **Data Operations** | `DATA`, `SHAPE`, `DTYPE`, `RANGE`, `MISSING`, `MEMORY` | Data characteristics |
| **Calculations** | `CALC`, `METRIC`, `STAT`, `CORR` | Computed values and statistics |
| **Artifacts** | `PLOT`, `ARTIFACT`, `TABLE`, `FIGURE` | Generated outputs |
| **Insights** | `FINDING`, `INSIGHT`, `PATTERN` | Discoveries |
| **Workflow** | `STEP`, `STAGE`, `CHECKPOINT`, `INFO`, `WARNING`, `ERROR` | Process tracking |
| **Scientific** | `CITATION`, `LIMITATION`, `NEXT_STEP`, `DECISION`, `SO_WHAT` | Research metadata |

### Marker Format

```python
# Basic marker
print("[OBJECTIVE] Analyze customer churn patterns")

# With subtype
print("[STAT:ci] 95% CI [0.89, 0.95]")

# With attributes
print("[STAGE:begin:id=S01_load_data]")
```

## Implementation Status

### Current Features ✓

- [x] MCP server with stdio transport
- [x] Python REPL tool (simplified subprocess mode)
- [x] Marker parsing (complete taxonomy)
- [x] Virtual environment detection
- [x] Timeout management
- [x] Error handling

### Future Enhancements

- [ ] Persistent Python sessions using `gyoshu_bridge.py`
- [ ] Unix socket communication for session state
- [ ] `notebook_write` tool for Jupyter notebook management
- [ ] `research_manage` tool for research project orchestration
- [ ] Session locking for concurrent access
- [ ] Checkpoint/resume capabilities

## Development

### Build

```bash
npm run build
```

### Watch mode

```bash
npm run dev
```

### Test

```bash
npm test
```

## Architecture

```
┌─────────────────────────────┐
│      Claude Code            │
│     (MCP Client)            │
└──────────┬──────────────────┘
           │
           │ MCP Protocol (stdio)
           │
           ▼
┌─────────────────────────────┐
│   jogyo-mcp-server          │
│   ┌─────────────────────┐   │
│   │  python_repl tool   │   │
│   │  - Execute Python   │   │
│   │  - Parse markers    │   │
│   └──────────┬──────────┘   │
└──────────────┼──────────────┘
               │
               ▼
     ┌─────────────────────┐
     │  Python subprocess  │
     │  (python3 -c code)  │
     └─────────────────────┘
```

### Future Architecture (with persistent bridge)

```
┌─────────────────────────────┐
│      Claude Code            │
└──────────┬──────────────────┘
           │
           ▼
┌─────────────────────────────┐
│   jogyo-mcp-server          │
│   ┌─────────────────────┐   │
│   │  python_repl tool   │   │
│   └──────────┬──────────┘   │
└──────────────┼──────────────┘
               │
               │ JSON-RPC (Unix socket)
               │
               ▼
     ┌─────────────────────┐
     │  gyoshu_bridge.py   │
     │  (persistent REPL)  │
     └─────────────────────┘
```

## Files

```
claude-code-port/
├── src/
│   ├── index.ts              # Entry point with stdio transport
│   ├── server.ts             # MCP server with tool registration
│   ├── tools/
│   │   └── python-repl.ts    # python_repl tool implementation
│   └── lib/
│       └── marker-parser.ts  # Marker parsing library
├── dist/                     # Compiled output
├── package.json
├── tsconfig.json
└── README.md
```

## License

MIT

## Related

- [My-Jogyo](../) - Full research automation system
- [MCP Design Document](./docs/MCP_SERVER_DESIGN.md) - Detailed architecture
- [Model Context Protocol](https://github.com/anthropics/model-context-protocol) - MCP specification
