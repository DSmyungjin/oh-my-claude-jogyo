#!/usr/bin/env node
/**
 * MCP Server Entry Point for My-Jogyo Claude Code Integration
 *
 * Exposes Python REPL capabilities via Model Context Protocol.
 */

import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { createServer } from './server.js';

async function main() {
  // Create the MCP server
  const server = createServer();

  // Use stdio transport for communication with Claude Code
  const transport = new StdioServerTransport();

  // Connect server to transport
  await server.connect(transport);

  // Log startup (to stderr so it doesn't interfere with stdio)
  console.error('[jogyo-mcp-server] Started successfully');
}

main().catch((error) => {
  console.error('[jogyo-mcp-server] Fatal error:', error);
  process.exit(1);
});
