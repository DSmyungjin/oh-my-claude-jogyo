# MCP Server Design for Claude Code Integration

## Executive Summary

This document outlines the design for a Model Context Protocol (MCP) server that exposes My-Jogyo's research automation capabilities to Claude Code. The MCP server will provide three primary tools: `python_repl`, `notebook_write`, and `research_manage`, enabling Claude Code to conduct data science research with persistent Python sessions, automatic notebook capture, and structured research management.

## 1. Architecture Overview

### 1.1 High-Level Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                           Claude Code                                   │
│                     (MCP Client / Host)                                 │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
                          MCP Protocol
                        (stdio or SSE)
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                        MCP Server                                       │
│  ┌───────────────┐  ┌──────────────────┐  ┌────────────────────┐        │
│  │ python_repl   │  │  notebook_write  │  │  research_manage   │        │
│  │    Tool       │  │      Tool        │  │       Tool         │        │
│  └───────┬───────┘  └────────┬─────────┘  └──────────┬─────────┘        │
│          │                   │                       │                   │
│          ▼                   ▼                       ▼                   │
│  ┌──────────────────────────────────────────────────────────────────┐   │
│  │                     Shared Core Libraries                         │   │
│  │  • session-lock.ts  • paths.ts  • atomic-write.ts                │   │
│  │  • marker-parser.ts • notebook-frontmatter.ts                    │   │
│  └──────────────────────────────────────────────────────────────────┘   │
└───────────────────────────────┬─────────────────────────────────────────┘
                                │
                        JSON-RPC 2.0
                      (Unix Socket)
                                │
                                ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                      gyoshu_bridge.py                                   │
│                   (Persistent Python REPL)                              │
│  • Code execution with timeout                                          │
│  • Scientific marker parsing                                            │
│  • Memory management                                                    │
│  • Variable persistence                                                 │
└─────────────────────────────────────────────────────────────────────────┘
```

### 1.2 Design Principles

1. **Reuse Existing Infrastructure**: Leverage the production-tested `gyoshu_bridge.py` and core libraries
2. **Session Isolation**: Each research session maintains isolated Python state
3. **Atomic Operations**: All file writes use atomic operations to prevent corruption
4. **Security First**: Path validation, symlink rejection, and sandboxed execution
5. **Structured Output**: Scientific markers enable structured data extraction

## 2. File Structure

```
claude-code-port/
├── package.json
├── tsconfig.json
├── src/
│   ├── index.ts                    # MCP server entry point
│   ├── server.ts                   # MCP server implementation
│   ├── tools/
│   │   ├── python-repl.ts          # python_repl tool implementation
│   │   ├── notebook-write.ts       # notebook_write tool implementation
│   │   └── research-manage.ts      # research_manage tool implementation
│   ├── bridge/
│   │   ├── bridge-manager.ts       # Python bridge lifecycle management
│   │   └── socket-client.ts        # JSON-RPC socket client
│   ├── lib/
│   │   ├── paths.ts                # Path resolution (adapted from src/lib/paths.ts)
│   │   ├── session-lock.ts         # Session locking (adapted)
│   │   ├── atomic-write.ts         # Atomic file operations (adapted)
│   │   ├── marker-parser.ts        # Marker parsing (adapted)
│   │   ├── cell-identity.ts        # Notebook cell ID management
│   │   └── notebook-frontmatter.ts # YAML frontmatter handling
│   └── types/
│       ├── mcp.ts                  # MCP protocol types
│       ├── bridge.ts               # Bridge communication types
│       └── notebook.ts             # Notebook types (nbformat 4.5)
├── bridge/
│   └── gyoshu_bridge.py            # Copy of existing Python bridge
├── docs/
│   └── MCP_SERVER_DESIGN.md        # This document
└── tests/
    ├── tools/
    │   ├── python-repl.test.ts
    │   ├── notebook-write.test.ts
    │   └── research-manage.test.ts
    └── integration/
        └── mcp-server.test.ts
```

## 3. Tool Definitions

### 3.1 python_repl Tool

Execute Python code in a persistent REPL environment with scientific markers and optional auto-capture to notebooks.

#### JSON Schema

```json
{
  "name": "python_repl",
  "description": "Execute Python code in a persistent REPL environment with scientific markers. Supports session persistence, timeout management, and auto-capture to Jupyter notebooks.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "action": {
        "type": "string",
        "enum": ["execute", "interrupt", "reset", "get_state"],
        "description": "Action to perform: execute (run code), interrupt (stop running code), reset (clear namespace), get_state (memory and variables)"
      },
      "sessionId": {
        "type": "string",
        "description": "Unique identifier for the research session. Variables persist across calls within the same session."
      },
      "code": {
        "type": "string",
        "description": "Python code to execute (required for 'execute' action)"
      },
      "executionLabel": {
        "type": "string",
        "description": "Human-readable label for this execution (e.g., 'Load and profile dataset')"
      },
      "executionTimeoutMs": {
        "type": "integer",
        "default": 300000,
        "description": "Timeout for code execution in milliseconds (default: 5 minutes)"
      },
      "queueTimeoutMs": {
        "type": "integer",
        "default": 30000,
        "description": "Timeout for acquiring session lock in milliseconds"
      },
      "projectDir": {
        "type": "string",
        "description": "Project directory containing .venv/. Defaults to current working directory."
      },
      "autoCapture": {
        "type": "boolean",
        "default": false,
        "description": "If true, automatically append code and outputs to notebook"
      },
      "reportTitle": {
        "type": "string",
        "description": "Notebook title for auto-capture (computes path as notebooks/{reportTitle}.ipynb)"
      }
    },
    "required": ["action", "sessionId"]
  }
}
```

#### Response Schema

```json
{
  "type": "object",
  "properties": {
    "success": { "type": "boolean" },
    "stdout": { "type": "string" },
    "stderr": { "type": "string" },
    "markers": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "type": { "type": "string" },
          "subtype": { "type": "string" },
          "content": { "type": "string" },
          "lineNumber": { "type": "integer" },
          "category": { "type": "string" },
          "valid": { "type": "boolean" }
        }
      }
    },
    "timing": {
      "type": "object",
      "properties": {
        "startedAt": { "type": "string", "format": "date-time" },
        "durationMs": { "type": "number" }
      }
    },
    "memory": {
      "type": "object",
      "properties": {
        "rssMb": { "type": "number" },
        "vmsMb": { "type": "number" }
      }
    },
    "error": {
      "type": "object",
      "properties": {
        "type": { "type": "string" },
        "message": { "type": "string" },
        "traceback": { "type": "string" }
      }
    },
    "executionCount": { "type": "integer" },
    "notebookCapture": {
      "type": "object",
      "properties": {
        "captured": { "type": "boolean" },
        "cellId": { "type": "string" },
        "cellIndex": { "type": "integer" }
      }
    }
  }
}
```

#### Marker Taxonomy

The Python bridge parses structured markers from stdout enabling Claude Code to extract structured data:

| Category | Markers | Description |
|----------|---------|-------------|
| Research Process | OBJECTIVE, HYPOTHESIS, EXPERIMENT, OBSERVATION, ANALYSIS, CONCLUSION | Core scientific method |
| Data Operations | DATA, SHAPE, DTYPE, RANGE, MISSING, MEMORY | Data characteristics |
| Calculations | CALC, METRIC, STAT, CORR | Computed values |
| Artifacts | PLOT, ARTIFACT, TABLE, FIGURE | Generated outputs |
| Insights | FINDING, INSIGHT, PATTERN | Discoveries |
| Workflow | STEP, STAGE, CHECKPOINT, INFO, WARNING, ERROR | Process tracking |
| Scientific | CITATION, LIMITATION, NEXT_STEP, DECISION, SO_WHAT | Research metadata |

Example usage in Python:
```python
print("[SHAPE] Dataset has 10000 rows, 15 columns")
print("[METRIC:accuracy] 0.95")
print("[FINDING] Strong negative correlation between tenure and churn")
```

---

### 3.2 notebook_write Tool

Create and update Jupyter notebooks with nbformat 4.5 compliance, cell ID tracking, and YAML frontmatter.

#### JSON Schema

```json
{
  "name": "notebook_write",
  "description": "Write and manage Jupyter notebooks. Supports creating notebooks, appending cells, updating report cells, and finalizing. Uses atomic writes and nbformat 4.5 with cell IDs.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "action": {
        "type": "string",
        "enum": ["ensure_notebook", "append_cell", "upsert_report_cell", "finalize", "read"],
        "description": "Operation to perform on notebook"
      },
      "reportTitle": {
        "type": "string",
        "description": "Title for the notebook (generates path: notebooks/{reportTitle}.ipynb)"
      },
      "cellType": {
        "type": "string",
        "enum": ["code", "markdown"],
        "description": "Cell type for append_cell action"
      },
      "source": {
        "type": "array",
        "items": { "type": "string" },
        "description": "Cell source lines for append_cell"
      },
      "outputs": {
        "type": "array",
        "description": "Cell outputs (stream/execute_result/display_data/error)"
      },
      "executionCount": {
        "type": "integer",
        "description": "Execution count for code cells"
      },
      "tags": {
        "type": "array",
        "items": { "type": "string" },
        "description": "Cell tags (Papermill-style): gyoshu-objective, gyoshu-hypothesis, gyoshu-data, etc."
      },
      "reportContent": {
        "type": "string",
        "description": "Markdown content for upsert_report_cell"
      },
      "cellId": {
        "type": "string",
        "description": "Cell ID for targeted operations (update/delete)"
      }
    },
    "required": ["action", "reportTitle"]
  }
}
```

#### Response Schema

```json
{
  "type": "object",
  "properties": {
    "success": { "type": "boolean" },
    "action": { "type": "string" },
    "created": { "type": "boolean" },
    "cellCount": { "type": "integer" },
    "cellId": { "type": "string" },
    "cellIndex": { "type": "integer" },
    "hasReportCell": { "type": "boolean" },
    "hasFrontmatter": { "type": "boolean" },
    "notebookPath": { "type": "string" },
    "message": { "type": "string" },
    "error": { "type": "string" }
  }
}
```

#### Frontmatter Schema

Notebooks include YAML frontmatter in the first cell for research metadata:

```yaml
---
schema_version: 1
reportTitle: customer-churn-analysis
slug: customer-churn-analysis
status: active
created: 2024-01-15T10:30:00Z
updated: 2024-01-15T14:22:00Z
tags:
  - machine-learning
  - classification
  - customer-analytics
outputs_dir: reports/customer-churn-analysis
runs:
  - id: run-001
    started: 2024-01-15T10:30:00Z
    status: completed
  - id: run-002
    started: 2024-01-15T14:00:00Z
    status: in_progress
---
```

---

### 3.3 research_manage Tool

Manage research sessions with notebook-centric storage, run tracking, and report generation.

#### JSON Schema

```json
{
  "name": "research_manage",
  "description": "Manage research projects with notebook-centric storage. Research metadata is stored in notebook YAML frontmatter. Supports creating, listing, updating research, and generating reports.",
  "inputSchema": {
    "type": "object",
    "properties": {
      "action": {
        "type": "string",
        "enum": [
          "create",
          "list",
          "get",
          "update",
          "add_run",
          "update_run",
          "generate_report",
          "export_pdf"
        ],
        "description": "Operation to perform"
      },
      "reportTitle": {
        "type": "string",
        "description": "Notebook/report title (e.g., 'customer-churn-analysis')"
      },
      "title": {
        "type": "string",
        "description": "Human-readable title for the research"
      },
      "goal": {
        "type": "string",
        "description": "Research objective"
      },
      "tags": {
        "type": "array",
        "items": { "type": "string" },
        "description": "Tags for categorization"
      },
      "status": {
        "type": "string",
        "enum": ["active", "completed", "archived"],
        "description": "Research status"
      },
      "runId": {
        "type": "string",
        "description": "Run identifier for run-specific operations"
      },
      "sessionId": {
        "type": "string",
        "description": "Python session ID to link with run"
      },
      "query": {
        "type": "string",
        "description": "Search query for list action"
      }
    },
    "required": ["action"]
  }
}
```

#### Response Schema

```json
{
  "type": "object",
  "properties": {
    "success": { "type": "boolean" },
    "action": { "type": "string" },
    "reportTitle": { "type": "string" },
    "notebookPath": { "type": "string" },
    "reportDir": { "type": "string" },
    "researches": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "reportTitle": { "type": "string" },
          "title": { "type": "string" },
          "status": { "type": "string" },
          "createdAt": { "type": "string" },
          "updatedAt": { "type": "string" },
          "runCount": { "type": "integer" },
          "tags": { "type": "array" }
        }
      }
    },
    "run": {
      "type": "object",
      "properties": {
        "id": { "type": "string" },
        "started": { "type": "string" },
        "ended": { "type": "string" },
        "status": { "type": "string" },
        "sessionId": { "type": "string" }
      }
    },
    "reportPath": { "type": "string" },
    "pdfPath": { "type": "string" },
    "error": { "type": "string" }
  }
}
```

## 4. Python Bridge Integration

### 4.1 Bridge Lifecycle

The MCP server reuses the existing `gyoshu_bridge.py` which:

1. **Spawns on First Request**: Bridge process starts when first `python_repl` tool call for a session
2. **Persists Across Calls**: Socket server remains running, variables persist
3. **Automatic Cleanup**: Idle bridges are cleaned up, or on session end
4. **Graceful Shutdown**: SIGINT -> SIGTERM -> SIGKILL escalation

### 4.2 Communication Protocol

```
┌─────────────────┐         ┌─────────────────────────┐
│   MCP Server    │◄───────►│     gyoshu_bridge.py    │
│   (TypeScript)  │ Socket  │       (Python)          │
└─────────────────┘         └─────────────────────────┘
        │                            │
        │  JSON-RPC 2.0 Request      │
        │  ─────────────────────►    │
        │                            │
        │  JSON-RPC 2.0 Response     │
        │  ◄─────────────────────    │
        │                            │
```

#### Request Format
```json
{
  "jsonrpc": "2.0",
  "id": "req_001",
  "method": "execute",
  "params": {
    "code": "import pandas as pd\ndf = pd.read_csv('data.csv')\nprint(f'[SHAPE] {df.shape}')",
    "timeout": 300
  }
}
```

#### Response Format
```json
{
  "jsonrpc": "2.0",
  "id": "req_001",
  "result": {
    "success": true,
    "stdout": "[SHAPE] (10000, 15)\n",
    "stderr": "",
    "markers": [
      {
        "type": "SHAPE",
        "subtype": null,
        "content": "(10000, 15)",
        "line_number": 1,
        "category": "data_operations",
        "valid": true
      }
    ],
    "timing": {
      "started_at": "2024-01-15T10:30:00.000Z",
      "duration_ms": 1234.56
    },
    "memory": {
      "rss_mb": 256.5,
      "vms_mb": 512.3
    }
  }
}
```

### 4.3 Bridge Manager Implementation

```typescript
// src/bridge/bridge-manager.ts
export class BridgeManager {
  private bridges: Map<string, BridgeMeta> = new Map();
  
  async ensureBridge(sessionId: string, projectDir?: string): Promise<BridgeMeta> {
    // Check for existing bridge
    const existing = this.bridges.get(sessionId);
    if (existing && await this.verifyBridge(existing)) {
      return existing;
    }
    
    // Spawn new bridge
    return this.spawnBridge(sessionId, projectDir);
  }
  
  private async spawnBridge(sessionId: string, projectDir?: string): Promise<BridgeMeta> {
    const socketPath = getBridgeSocketPath(sessionId);
    const bridgePath = path.join(__dirname, '../../bridge/gyoshu_bridge.py');
    const pythonPath = await this.findPythonPath(projectDir);
    
    const proc = spawn(pythonPath, [bridgePath, '--server', '--socket', socketPath], {
      stdio: ['ignore', 'ignore', 'pipe'],
      cwd: projectDir || process.cwd(),
      detached: true,
    });
    
    proc.unref();
    
    // Wait for socket to be ready
    await this.waitForSocket(socketPath);
    
    const meta: BridgeMeta = {
      pid: proc.pid,
      socketPath,
      sessionId,
      startedAt: new Date().toISOString(),
    };
    
    this.bridges.set(sessionId, meta);
    return meta;
  }
}
```

## 5. Resource Definitions

The MCP server exposes resources for introspection and context:

### 5.1 Session State Resource

```json
{
  "uri": "jogyo://session/{sessionId}/state",
  "name": "Python Session State",
  "description": "Current memory usage and defined variables in the Python session",
  "mimeType": "application/json"
}
```

### 5.2 Notebook Resource

```json
{
  "uri": "jogyo://notebook/{reportTitle}",
  "name": "Research Notebook",
  "description": "Jupyter notebook with research cells and frontmatter",
  "mimeType": "application/x-ipynb+json"
}
```

### 5.3 Marker Taxonomy Resource

```json
{
  "uri": "jogyo://markers/taxonomy",
  "name": "Scientific Marker Taxonomy",
  "description": "Available marker types for structured output",
  "mimeType": "application/json"
}
```

## 6. Security Considerations

### 6.1 Path Validation

All path inputs are validated using `validatePathSegment()`:
- Blocks directory traversal (`..`, `.`)
- Rejects path separators (`/`, `\`)
- Prevents null bytes
- Rejects Windows reserved names
- Enforces 255-byte limit

### 6.2 Symlink Protection

- `O_NOFOLLOW` for file reads
- `lstat` verification before operations
- Atomic writes never follow symlinks

### 6.3 Session Isolation

- Each session has its own Unix socket
- Session IDs are hashed to prevent traversal
- Lock files prevent concurrent access

### 6.4 Sandboxed Execution

- Python bridge runs in subprocess
- Timeout escalation prevents hangs
- Memory usage is monitored

## 7. Implementation Phases

### Phase 1: Core Infrastructure (Week 1)
- [ ] MCP server scaffold with stdio transport
- [ ] Port path resolution and session lock libraries
- [ ] Implement bridge manager with socket client

### Phase 2: python_repl Tool (Week 2)
- [ ] Execute action with marker parsing
- [ ] Interrupt, reset, get_state actions
- [ ] Auto-capture integration

### Phase 3: notebook_write Tool (Week 3)
- [ ] ensure_notebook with frontmatter
- [ ] append_cell with outputs
- [ ] upsert_report_cell
- [ ] Cell ID tracking

### Phase 4: research_manage Tool (Week 4)
- [ ] Create/list/get/update research
- [ ] Run tracking
- [ ] Report generation

### Phase 5: Testing & Documentation (Week 5)
- [ ] Unit tests for all tools
- [ ] Integration tests with Claude Code
- [ ] User documentation

## 8. Usage Examples

### 8.1 Complete Research Workflow

```typescript
// 1. Create research project
await tools.research_manage({
  action: "create",
  reportTitle: "customer-churn-analysis",
  title: "Customer Churn Prediction",
  goal: "Identify factors leading to customer churn",
  tags: ["machine-learning", "classification"]
});

// 2. Execute Python code with auto-capture
await tools.python_repl({
  action: "execute",
  sessionId: "session-001",
  code: `
import pandas as pd
df = pd.read_csv('customers.csv')
print(f"[SHAPE] Dataset: {df.shape[0]} rows, {df.shape[1]} columns")
print(f"[MISSING] Null values: {df.isnull().sum().sum()}")
  `,
  autoCapture: true,
  reportTitle: "customer-churn-analysis"
});

// 3. Add analysis findings
await tools.notebook_write({
  action: "append_cell",
  reportTitle: "customer-churn-analysis",
  cellType: "markdown",
  source: [
    "## Key Findings\n",
    "\n",
    "1. High churn rate in first 3 months\n",
    "2. Strong correlation with support tickets\n"
  ],
  tags: ["gyoshu-finding"]
});

// 4. Generate final report
await tools.research_manage({
  action: "generate_report",
  reportTitle: "customer-churn-analysis"
});
```

## 9. Configuration

### 9.1 MCP Server Configuration

```json
{
  "mcpServers": {
    "jogyo": {
      "command": "npx",
      "args": ["jogyo-mcp-server"],
      "env": {
        "GYOSHU_PROJECT_ROOT": "/path/to/project",
        "GYOSHU_DEBUG": "1"
      }
    }
  }
}
```

### 9.2 Environment Variables

| Variable | Description | Default |
|----------|-------------|---------|
| `GYOSHU_PROJECT_ROOT` | Project root directory | Auto-detected |
| `GYOSHU_RUNTIME_DIR` | Runtime directory for sockets | OS temp dir |
| `GYOSHU_DEBUG` | Enable debug logging | `0` |
| `GYOSHU_MAX_CAPTURE_CHARS` | Max output capture size | `1048576` (1MB) |

## 10. Appendix: Type Definitions

### 10.1 Bridge Types

```typescript
// src/types/bridge.ts
export interface BridgeMeta {
  pid: number;
  socketPath: string;
  sessionId: string;
  startedAt: string;
  processStartTime?: number;
  pythonEnv?: {
    pythonPath: string;
    type: 'venv';
  };
}

export interface ExecuteResult {
  success: boolean;
  stdout: string;
  stderr: string;
  markers: ParsedMarker[];
  artifacts: unknown[];
  timing: {
    started_at: string;
    duration_ms: number;
  };
  memory: {
    rss_mb: number;
    vms_mb: number;
  };
  error?: {
    type: string;
    message: string;
    traceback: string;
  };
}
```

### 10.2 Notebook Types

```typescript
// src/types/notebook.ts
export interface Notebook {
  cells: NotebookCell[];
  metadata: {
    kernelspec: {
      display_name: string;
      language: string;
      name: string;
    };
    language_info: {
      name: string;
      version: string;
      mimetype: string;
      file_extension: string;
    };
    gyoshu?: GyoshuNotebookMetadata;
  };
  nbformat: 4;
  nbformat_minor: 5;
}

export interface NotebookCell {
  cell_type: 'code' | 'markdown' | 'raw';
  id: string;
  source: string[];
  metadata: Record<string, unknown>;
  execution_count?: number | null;
  outputs?: CellOutput[];
}
```

---

*Document Version: 1.0*
*Created: 2025-01-14*
*Author: Oracle (Architecture Analysis)*
