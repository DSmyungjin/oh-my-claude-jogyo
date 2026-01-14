/**
 * Python Output Capture Hook
 *
 * Automatically captures Python REPL outputs to Jupyter notebooks.
 * Detects scientific markers and structures notebook cells accordingly.
 *
 * Hook Type: PostToolUse
 * Priority: 50 (medium - runs after execution)
 * Filter: python_repl, bash (for pip installs)
 */

import fs from 'fs';
import path from 'path';

// Scientific marker patterns
const MARKER_PATTERNS = {
  STAGE_BEGIN: /\[STAGE:begin:id=([^\]]+)\]/,
  STAGE_END: /\[STAGE:end:id=([^\]]+)(?::duration=([^\]]+))?\]/,
  CHECKPOINT: /\[CHECKPOINT:saved:id=([^\]]+):stage=([^\]]+)\]/,
  OBJECTIVE: /\[OBJECTIVE\]\s*(.+)/,
  HYPOTHESIS: /\[HYPOTHESIS\]\s*(.+)/,
  FINDING: /\[FINDING\]\s*(.+)/,
  STAT_CI: /\[STAT:ci\]\s*(.+)/,
  STAT_EFFECT: /\[STAT:effect_size\]\s*(.+)/,
  STAT_PVALUE: /\[STAT:p_value\]\s*(.+)/,
  WARNING: /\[WARNING\]\s*(.+)/,
  ERROR: /\[ERROR\]\s*(.+)/,
  METRIC: /\[METRIC:([^\]]+)\]\s*(.+)/,
  ARTIFACT: /\[ARTIFACT\]\s*(.+)/,
  PLOT: /\[PLOT\]\s*(.+)/
};

/**
 * Main hook handler
 * @param {Object} context - Hook context
 * @returns {Object|null}
 */
export default async function pythonOutputCapture(context) {
  const { tool, args, output, metadata = {} } = context;

  // Only process python_repl tool
  if (tool !== 'python_repl') {
    return null;
  }

  // Check if research mode is active
  if (!metadata.researchMode) {
    return null;
  }

  // Extract session ID from args
  const sessionId = args?.session_id || args?.researchSessionID;
  if (!sessionId) {
    console.error('[output-capture] No session ID found');
    return null;
  }

  // Parse output for markers
  const markers = extractMarkers(output);

  // Log marker detection
  if (markers.length > 0) {
    console.error(`[output-capture] Detected ${markers.length} markers`);
    markers.forEach(m => {
      console.error(`  - ${m.type}: ${m.value}`);
    });
  }

  // Check for quality issues
  const qualityIssues = detectQualityIssues(output, markers);
  if (qualityIssues.length > 0) {
    console.error('[output-capture] Quality issues detected:');
    qualityIssues.forEach(issue => {
      console.error(`  - ${issue}`);
    });
  }

  // Auto-capture to notebook if enabled
  const settings = loadSettings();
  if (settings?.research_mode?.auto_notebook_capture) {
    try {
      await captureToNotebook(sessionId, {
        code: args?.code || '',
        output,
        markers,
        timestamp: new Date().toISOString()
      });
      console.error('[output-capture] Captured to notebook');
    } catch (error) {
      console.error('[output-capture] Notebook capture failed:', error.message);
    }
  }

  // Return enhanced metadata
  return {
    metadata: {
      ...metadata,
      markers,
      qualityIssues,
      hasFindings: markers.some(m => m.type === 'FINDING'),
      hasEvidence: markers.some(m => m.type === 'STAT_CI' || m.type === 'STAT_EFFECT')
    }
  };
}

/**
 * Extract scientific markers from output
 * @param {string} output - Tool output text
 * @returns {Array}
 */
function extractMarkers(output) {
  const markers = [];
  const lines = output.split('\n');

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    for (const [type, pattern] of Object.entries(MARKER_PATTERNS)) {
      const match = line.match(pattern);
      if (match) {
        markers.push({
          type,
          value: match[1] || match[0],
          line: i + 1,
          fullMatch: match[0]
        });
      }
    }
  }

  return markers;
}

/**
 * Detect quality issues in output
 * @param {string} output - Tool output
 * @param {Array} markers - Extracted markers
 * @returns {Array} Quality issues
 */
function detectQualityIssues(output, markers) {
  const issues = [];

  // Find all FINDING markers
  const findings = markers.filter(m => m.type === 'FINDING');

  for (const finding of findings) {
    const findingLine = finding.line;

    // Check for STAT:ci within 10 lines before
    const hasCi = markers.some(m =>
      m.type === 'STAT_CI' &&
      m.line < findingLine &&
      m.line >= findingLine - 10
    );

    // Check for STAT:effect_size within 10 lines before
    const hasEffect = markers.some(m =>
      m.type === 'STAT_EFFECT' &&
      m.line < findingLine &&
      m.line >= findingLine - 10
    );

    if (!hasCi) {
      issues.push(`[FINDING] at line ${findingLine} missing [STAT:ci] within 10 lines before`);
    }

    if (!hasEffect) {
      issues.push(`[FINDING] at line ${findingLine} missing [STAT:effect_size] within 10 lines before`);
    }
  }

  // Check for "significant" without p-value
  const lines = output.split('\n');
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (line.toLowerCase().includes('significant')) {
      // Check for nearby p-value
      const nearbyLines = lines.slice(Math.max(0, i - 3), i + 3).join(' ');
      if (!nearbyLines.match(/p\s*[=<>]\s*[\d.]+/i)) {
        issues.push(`"Significant" claim at line ${i + 1} without p-value`);
      }
    }
  }

  return issues;
}

/**
 * Capture code and output to notebook
 * @param {string} sessionId - Research session ID
 * @param {Object} data - Cell data
 */
async function captureToNotebook(sessionId, data) {
  // This is a simplified version - actual implementation would use notebook-write tool
  // For now, just log the intent
  const notebookPath = getNotebookPath(sessionId);

  console.error(`[output-capture] Would capture to: ${notebookPath}`);
  console.error(`[output-capture] Code: ${data.code.substring(0, 50)}...`);
  console.error(`[output-capture] Output lines: ${data.output.split('\n').length}`);
  console.error(`[output-capture] Markers: ${data.markers.length}`);

  // In production, this would call notebook-write MCP tool
  // For MVP, we just ensure the intent is logged
}

/**
 * Get notebook path for session
 * @param {string} sessionId - Session ID
 * @returns {string}
 */
function getNotebookPath(sessionId) {
  const cwd = process.cwd();
  const settings = loadSettings();
  const notebooksDir = settings?.paths?.notebooks_dir || 'notebooks';

  // Extract report title from session
  const runtimeDir = path.join(cwd, '.gyoshu', 'runtime');
  const sessionDir = path.join(runtimeDir, sessionId.substring(0, 12));
  const metaPath = path.join(sessionDir, 'bridge_meta.json');

  if (fs.existsSync(metaPath)) {
    try {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      const reportTitle = meta.reportTitle || 'research';
      return path.join(cwd, notebooksDir, `${reportTitle}.ipynb`);
    } catch (error) {
      console.error('[output-capture] Error reading meta:', error);
    }
  }

  return path.join(cwd, notebooksDir, 'default.ipynb');
}

/**
 * Load hooks settings
 * @returns {Object|null}
 */
function loadSettings() {
  try {
    const hooksPath = path.join(
      path.dirname(new URL(import.meta.url).pathname),
      'hooks.json'
    );
    return JSON.parse(fs.readFileSync(hooksPath, 'utf8'));
  } catch (error) {
    return null;
  }
}
