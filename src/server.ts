/**
 * MCP Server Implementation
 *
 * Registers tools and handles requests from Claude Code.
 */

import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { z } from 'zod';
import { executePythonRepl } from './tools/python-repl.js';

/**
 * Create and configure the MCP server
 */
export function createServer(): McpServer {
  const server = new McpServer({
    name: 'jogyo-mcp-server',
    version: '0.1.0',
  });

  // Register python_repl tool
  server.registerTool(
    'python_repl',
    {
      description:
        'Execute Python code in a persistent REPL environment with scientific markers. ' +
        'Supports session persistence, timeout management, and structured output for research workflows.',
      inputSchema: {
        action: z
          .enum(['execute', 'reset', 'get_state'])
          .describe(
            'Action to perform: execute (run code), reset (clear namespace), get_state (show variables)'
          ),
        sessionId: z
          .string()
          .describe(
            'Unique identifier for the research session. Variables persist across calls within the same session.'
          ),
        code: z.string().optional().describe("Python code to execute (required for 'execute' action)"),
        executionLabel: z
          .string()
          .optional()
          .describe("Human-readable label for this execution (e.g., 'Load and profile dataset')"),
        executionTimeoutMs: z
          .number()
          .optional()
          .describe('Timeout for code execution in milliseconds (default: 300000 = 5 minutes)'),
        projectDir: z
          .string()
          .optional()
          .describe('Project directory containing .venv/. Defaults to current working directory.'),
      },
    },
    async (args) => {
      try {
        const result = await executePythonRepl(args);

        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(result, null, 2),
            },
          ],
        };
      } catch (error) {
        const errorMessage = error instanceof Error ? error.message : String(error);
        return {
          content: [
            {
              type: 'text',
              text: JSON.stringify(
                {
                  success: false,
                  error: {
                    type: 'ExecutionError',
                    message: errorMessage,
                  },
                },
                null,
                2
              ),
            },
          ],
          isError: true,
        };
      }
    }
  );

  return server;
}
