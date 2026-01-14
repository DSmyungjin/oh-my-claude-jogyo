/**
 * Keyword Detector Hook
 *
 * Detects research keywords in user prompts and injects research mode context.
 * Triggers: /gyoshu, /analyze, /research, "hypothesis", "experiment", etc.
 *
 * Hook Type: UserPromptSubmit
 * Priority: 100 (high - runs early to set context)
 */

import fs from 'fs';
import path from 'path';

// Research activation keywords
const RESEARCH_KEYWORDS = [
  '/gyoshu',
  '/gyoshu-auto',
  '/analyze',
  '/research',
  'hypothesis',
  'experiment',
  'statistical test',
  'correlation',
  'regression',
  'data analysis',
  'exploratory data',
  'EDA',
  'causal',
  'validate hypothesis'
];

// Research mode context injection
const RESEARCH_MODE_CONTEXT = `
[RESEARCH MODE ACTIVATED]

You are now in Gyoshu research mode. Follow the My-Jogyo research workflow:

1. **Session Setup**: Use research-manager to create a session
2. **Bounded Stages**: Work in 4-minute stages (S01_load, S02_explore, etc.)
3. **Structured Markers**: Use [OBJECTIVE], [HYPOTHESIS], [FINDING], etc.
4. **Statistical Evidence**: Every [FINDING] needs [STAT:ci] and [STAT:effect_size]
5. **Verification**: Major claims require independent verification

Core Principles:
- NEVER hallucinate results - execute code incrementally
- ALWAYS use scientific markers for structured output
- ALWAYS report CI and effect size for findings
- ALWAYS acknowledge limitations with [LIMITATION]

Available Tools:
- python_repl(code, session_id) - Execute Python with persistent state
- notebook_write(session_id, content) - Capture to Jupyter notebook
- research_manage(action, title, data) - Manage research sessions

See CLAUDE.md for complete marker taxonomy and quality gates.
`;

/**
 * Main hook handler
 * @param {Object} context - Hook context from Claude Code
 * @returns {Object} Modified context or null
 */
export default async function keywordDetector(context) {
  const { userPrompt, metadata = {} } = context;

  // Check if prompt contains research keywords
  const lowerPrompt = userPrompt.toLowerCase();
  const hasResearchKeyword = RESEARCH_KEYWORDS.some(keyword =>
    lowerPrompt.includes(keyword.toLowerCase())
  );

  if (!hasResearchKeyword) {
    return null; // No modification needed
  }

  // Check if already in research mode
  if (metadata.researchMode === true) {
    return null; // Already activated
  }

  // Detect AUTO mode request
  const isAutoMode = lowerPrompt.includes('/gyoshu-auto') ||
                     lowerPrompt.includes('autonomous') ||
                     lowerPrompt.includes('auto mode');

  // Extract potential research goal
  const goalMatch = userPrompt.match(/goal[:\s]+([^\n.]+)/i);
  const goal = goalMatch ? goalMatch[1].trim() : null;

  // Log detection
  console.error('[keyword-detector] Research mode detected');
  console.error(`[keyword-detector] AUTO mode: ${isAutoMode}`);
  if (goal) {
    console.error(`[keyword-detector] Extracted goal: ${goal}`);
  }

  // Inject research context
  const enhancedPrompt = `${RESEARCH_MODE_CONTEXT}\n\n${userPrompt}`;

  return {
    userPrompt: enhancedPrompt,
    metadata: {
      ...metadata,
      researchMode: true,
      autoMode: isAutoMode,
      researchGoal: goal,
      activatedAt: new Date().toISOString()
    }
  };
}

/**
 * Check if currently in research session
 * @param {string} cwd - Current working directory
 * @returns {boolean}
 */
function isInResearchSession(cwd) {
  const runtimeDir = path.join(cwd, '.gyoshu', 'runtime');

  if (!fs.existsSync(runtimeDir)) {
    return false;
  }

  try {
    const sessions = fs.readdirSync(runtimeDir);
    return sessions.length > 0;
  } catch (error) {
    return false;
  }
}

/**
 * Get active session info
 * @param {string} cwd - Current working directory
 * @returns {Object|null}
 */
function getActiveSession(cwd) {
  const runtimeDir = path.join(cwd, '.gyoshu', 'runtime');

  if (!fs.existsSync(runtimeDir)) {
    return null;
  }

  try {
    const sessions = fs.readdirSync(runtimeDir);
    if (sessions.length === 0) return null;

    // Return most recent session
    const sessionId = sessions[0];
    const metaPath = path.join(runtimeDir, sessionId, 'bridge_meta.json');

    if (fs.existsSync(metaPath)) {
      const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
      return {
        sessionId: meta.sessionId,
        reportTitle: meta.reportTitle || 'Unknown',
        created: meta.created || Date.now()
      };
    }
  } catch (error) {
    console.error('[keyword-detector] Error reading session:', error);
  }

  return null;
}
