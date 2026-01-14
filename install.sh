#!/bin/bash
# Jogyo for Claude Code - Installation Script
# Installs MCP server, hooks, and skills for scientific research automation

set -e

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
CLAUDE_DIR="${HOME}/.claude"
HOOKS_DIR="${CLAUDE_DIR}"
SKILLS_DIR="${CLAUDE_DIR}/commands"

echo "======================================"
echo "  Jogyo for Claude Code - Installer"
echo "======================================"
echo ""

# Check Node.js version
if ! command -v node &> /dev/null; then
    echo "Error: Node.js is required. Please install Node.js >= 20.0.0"
    exit 1
fi

NODE_VERSION=$(node -v | cut -d'v' -f2 | cut -d'.' -f1)
if [ "$NODE_VERSION" -lt 20 ]; then
    echo "Error: Node.js >= 20.0.0 required, found $(node -v)"
    exit 1
fi

echo "[1/5] Installing npm dependencies..."
cd "$SCRIPT_DIR"
npm install --silent

echo "[2/5] Building MCP server..."
npm run build --silent

echo "[3/5] Creating Claude directories..."
mkdir -p "$CLAUDE_DIR"
mkdir -p "$SKILLS_DIR"

echo "[4/5] Installing hooks..."
# Copy hooks.json
if [ -f "${HOOKS_DIR}/hooks.json" ]; then
    echo "       Backing up existing hooks.json..."
    cp "${HOOKS_DIR}/hooks.json" "${HOOKS_DIR}/hooks.json.backup.$(date +%Y%m%d%H%M%S)"
fi

# Merge or install hooks
if [ -f "${HOOKS_DIR}/hooks.json" ]; then
    echo "       Merging hooks configuration..."
    # For now, just notify user to merge manually
    echo "       NOTE: Existing hooks.json found. Please merge manually:"
    echo "       Source: ${SCRIPT_DIR}/src/hooks/hooks.json"
    echo "       Target: ${HOOKS_DIR}/hooks.json"
else
    cp "${SCRIPT_DIR}/src/hooks/hooks.json" "${HOOKS_DIR}/hooks.json"
    echo "       Installed hooks.json"
fi

# Copy hook scripts
mkdir -p "${HOOKS_DIR}/hooks-scripts"
cp "${SCRIPT_DIR}/src/hooks/"*.mjs "${HOOKS_DIR}/hooks-scripts/" 2>/dev/null || true
echo "       Installed hook scripts to ${HOOKS_DIR}/hooks-scripts/"

echo "[5/5] Installing skills..."
# Copy skills
cp -r "${SCRIPT_DIR}/src/skills/gyoshu" "${SKILLS_DIR}/" 2>/dev/null || true
cp -r "${SCRIPT_DIR}/src/skills/data-analysis" "${SKILLS_DIR}/" 2>/dev/null || true
echo "       Installed skills to ${SKILLS_DIR}/"

# Append CLAUDE.md to user's CLAUDE.md
if [ -f "${CLAUDE_DIR}/CLAUDE.md" ]; then
    echo ""
    echo "NOTE: Existing CLAUDE.md found."
    echo "      You may want to merge the research agent instructions from:"
    echo "      ${SCRIPT_DIR}/CLAUDE.md"
else
    cp "${SCRIPT_DIR}/CLAUDE.md" "${CLAUDE_DIR}/CLAUDE.md"
    echo "       Installed CLAUDE.md"
fi

echo ""
echo "======================================"
echo "  Installation Complete!"
echo "======================================"
echo ""
echo "MCP Server Setup:"
echo "  Add to your Claude Code settings (settings.json or via MCP config):"
echo ""
echo '  "mcpServers": {'
echo '    "jogyo": {'
echo "      \"command\": \"node\","
echo "      \"args\": [\"${SCRIPT_DIR}/dist/index.js\"]"
echo '    }'
echo '  }'
echo ""
echo "Quick Test:"
echo "  1. Restart Claude Code"
echo "  2. Type: /gyoshu"
echo "  3. Or try: python_repl tool in Claude Code"
echo ""
echo "Documentation:"
echo "  - ${SCRIPT_DIR}/README.md"
echo "  - ${SCRIPT_DIR}/docs/MCP_SERVER_DESIGN.md"
echo ""
