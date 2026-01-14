/**
 * Python REPL Tool Implementation
 *
 * Simplified version that spawns a Python subprocess for each execution.
 * This is a minimal implementation for the initial MCP server.
 *
 * Future enhancement: Use the full gyoshu_bridge.py with persistent sessions.
 */

import { spawn } from 'child_process';
import { parseMarkers } from '../lib/marker-parser.js';

interface ExecutePythonArgs {
  action: 'execute' | 'reset' | 'get_state';
  sessionId: string;
  code?: string;
  executionLabel?: string;
  executionTimeoutMs?: number;
  projectDir?: string;
}

interface ExecuteResult {
  success: boolean;
  stdout: string;
  stderr: string;
  markers?: Array<{
    type: string;
    subtype?: string;
    content: string;
    lineNumber: number;
    valid: boolean;
  }>;
  timing?: {
    startedAt: string;
    durationMs: number;
  };
  error?: {
    type: string;
    message: string;
    traceback?: string;
  };
}

/**
 * Execute Python code in a subprocess
 *
 * This is a simplified implementation that spawns Python for each execution.
 * Future versions will use the persistent gyoshu_bridge.py.
 */
export async function executePythonRepl(args: ExecutePythonArgs): Promise<ExecuteResult> {
  const { action, code, executionTimeoutMs = 300000, projectDir } = args;

  // Handle non-execute actions
  if (action === 'reset') {
    return {
      success: true,
      stdout: 'Session reset (simplified mode: no persistent state)',
      stderr: '',
    };
  }

  if (action === 'get_state') {
    return {
      success: true,
      stdout: 'Session state query (simplified mode: no persistent state)',
      stderr: '',
    };
  }

  // Execute action requires code
  if (!code) {
    throw new Error('Code is required for execute action');
  }

  const startTime = Date.now();
  const startedAt = new Date().toISOString();

  try {
    // Find Python executable (prefer .venv if available)
    const pythonPath = await findPythonPath(projectDir);

    // Execute Python code
    const result = await executePython(pythonPath, code, executionTimeoutMs);

    const durationMs = Date.now() - startTime;

    // Parse markers from stdout
    const parseResult = parseMarkers(result.stdout);

    return {
      success: result.exitCode === 0,
      stdout: result.stdout,
      stderr: result.stderr,
      markers: parseResult.markers.map((m) => ({
        type: m.type,
        subtype: m.subtype,
        content: m.content,
        lineNumber: m.lineNumber,
        valid: m.valid,
      })),
      timing: {
        startedAt,
        durationMs,
      },
      error: result.exitCode !== 0 ? {
        type: 'PythonExecutionError',
        message: result.stderr || 'Python execution failed',
        traceback: result.stderr,
      } : undefined,
    };
  } catch (error) {
    const durationMs = Date.now() - startTime;
    const errorMessage = error instanceof Error ? error.message : String(error);

    return {
      success: false,
      stdout: '',
      stderr: errorMessage,
      timing: {
        startedAt,
        durationMs,
      },
      error: {
        type: 'ExecutionError',
        message: errorMessage,
      },
    };
  }
}

/**
 * Find Python executable (prefer virtualenv if available)
 */
async function findPythonPath(projectDir?: string): Promise<string> {
  const cwd = projectDir || process.cwd();

  // Check for .venv/bin/python
  const venvPython = `${cwd}/.venv/bin/python`;

  try {
    // Try to verify venv python exists
    const fs = await import('fs/promises');
    await fs.access(venvPython);
    return venvPython;
  } catch {
    // Fall back to system python3
    return 'python3';
  }
}

/**
 * Execute Python code in a subprocess
 */
function executePython(
  pythonPath: string,
  code: string,
  timeoutMs: number
): Promise<{ stdout: string; stderr: string; exitCode: number }> {
  return new Promise((resolve, reject) => {
    const proc = spawn(pythonPath, ['-c', code], {
      timeout: timeoutMs,
    });

    let stdout = '';
    let stderr = '';

    proc.stdout.on('data', (data) => {
      stdout += data.toString();
    });

    proc.stderr.on('data', (data) => {
      stderr += data.toString();
    });

    proc.on('close', (code) => {
      resolve({
        stdout,
        stderr,
        exitCode: code || 0,
      });
    });

    proc.on('error', (error) => {
      reject(error);
    });
  });
}
