/**
 * Research Continuation Hook
 *
 * Reminds about incomplete research and auto-continues in AUTO mode.
 * Similar to ralph-loop but specifically for Gyoshu research workflow.
 *
 * Hook Type: Stop
 * Priority: 100 (high - critical for workflow continuation)
 */

import fs from 'fs';
import path from 'path';

// Terminal promise tags that indicate completion
const TERMINAL_TAGS = [
  'GYOSHU_AUTO_COMPLETE',
  'GYOSHU_AUTO_BLOCKED',
  'GYOSHU_AUTO_BUDGET_EXHAUSTED'
];

/**
 * Main hook handler
 * @param {Object} context - Hook context
 * @returns {Object|null}
 */
export default async function researchContinuation(context) {
  const { metadata = {}, lastOutput = '' } = context;

  // Check if in research mode
  if (!metadata.researchMode) {
    return null; // Not in research mode
  }

  // Check if AUTO mode is active
  if (!metadata.autoMode) {
    // Interactive mode - just remind about incomplete work
    return handleInteractiveMode(context);
  }

  // AUTO mode - check for continuation
  return handleAutoMode(context);
}

/**
 * Handle interactive mode - reminder only
 * @param {Object} context
 * @returns {Object|null}
 */
function handleInteractiveMode(context) {
  const { metadata } = context;
  const sessionInfo = getActiveSessionInfo();

  if (!sessionInfo) {
    return null; // No active session
  }

  // Check if session has uncompleted stages
  const incompleteStages = sessionInfo.stages?.filter(s => s.status !== 'completed') || [];

  if (incompleteStages.length === 0) {
    return null; // All stages complete
  }

  console.error('[research-continuation] Incomplete research detected');
  console.error(`[research-continuation] Session: ${sessionInfo.reportTitle}`);
  console.error(`[research-continuation] Incomplete stages: ${incompleteStages.length}`);

  const reminder = `
[RESEARCH REMINDER]

You have an incomplete research session:

Session: ${sessionInfo.reportTitle}
Incomplete Stages: ${incompleteStages.map(s => s.id).join(', ')}

Next Steps:
1. Continue working on: ${incompleteStages[0].id}
2. Or use: /gyoshu continue
3. Or use: /gyoshu report (to generate partial report)

Research is not complete until all objectives are verified.
`;

  return {
    continuePrompt: reminder,
    preventStop: false // Don't force continuation in interactive mode
  };
}

/**
 * Handle AUTO mode - automatic continuation
 * @param {Object} context
 * @returns {Object|null}
 */
function handleAutoMode(context) {
  const { metadata, lastOutput } = context;

  // Check for terminal tags
  const hasTerminalTag = TERMINAL_TAGS.some(tag =>
    lastOutput.includes(`[PROMISE:${tag}]`)
  );

  if (hasTerminalTag) {
    console.error('[research-continuation] Terminal tag detected - stopping AUTO mode');
    return null; // Allow stop
  }

  // Load auto-loop state
  const autoState = loadAutoLoopState(metadata.researchGoal);

  if (!autoState) {
    console.error('[research-continuation] No auto-loop state found');
    return null;
  }

  // Check budget limits
  const budgetCheck = checkBudgets(autoState);
  if (budgetCheck.exceeded) {
    console.error('[research-continuation] Budget exhausted:', budgetCheck.reason);

    const exhaustedMessage = `
[AUTO MODE STOPPED - BUDGET EXHAUSTED]

Reason: ${budgetCheck.reason}

Cycles: ${autoState.budgets.currentCycle} / ${autoState.budgets.maxCycles}
Tool Calls: ${autoState.budgets.totalToolCalls} / ${autoState.budgets.maxToolCalls}

[PROMISE:GYOSHU_AUTO_BUDGET_EXHAUSTED]
`;

    return {
      continuePrompt: exhaustedMessage,
      preventStop: false // Stop allowed
    };
  }

  // Build continuation prompt
  const continuationPrompt = buildContinuationPrompt(autoState);

  console.error('[research-continuation] Auto-continuing research');
  console.error(`[research-continuation] Cycle: ${autoState.iteration}/${autoState.maxIterations}`);

  return {
    continuePrompt: continuationPrompt,
    preventStop: true // Force continuation
  };
}

/**
 * Build continuation prompt for AUTO mode
 * @param {Object} state - Auto-loop state
 * @returns {string}
 */
function buildContinuationPrompt(state) {
  return `
[AUTO-CONTINUATION] Cycle ${state.iteration}/${state.maxIterations}

Previous Decision: ${state.lastDecision || 'INITIAL'}
Trust Score: ${state.trustScore || 'N/A'}
Goal Status: ${state.goalGateStatus || 'PENDING'}

Budget:
- Cycles: ${state.budgets.currentCycle} / ${state.budgets.maxCycles}
- Tool Calls: ${state.budgets.totalToolCalls} / ${state.budgets.maxToolCalls}

Next Objective: ${state.nextObjective || 'Continue research toward goal'}

RULES:
1. Do NOT ask user what to do
2. Do NOT stop until: COMPLETE, BLOCKED, or BUDGET_EXHAUSTED
3. Execute next stage autonomously
4. Verify results with Baksa (trust score >= 80)
5. Emit promise tag when terminal condition reached:
   - [PROMISE:GYOSHU_AUTO_COMPLETE] when goal achieved
   - [PROMISE:GYOSHU_AUTO_BLOCKED] when stuck
   - [PROMISE:GYOSHU_AUTO_BUDGET_EXHAUSTED] when budget exceeded

Continue research now.
`;
}

/**
 * Get active session info
 * @returns {Object|null}
 */
function getActiveSessionInfo() {
  const cwd = process.cwd();
  const runtimeDir = path.join(cwd, '.gyoshu', 'runtime');

  if (!fs.existsSync(runtimeDir)) {
    return null;
  }

  try {
    const sessions = fs.readdirSync(runtimeDir);
    if (sessions.length === 0) return null;

    // Get first session
    const sessionId = sessions[0];
    const sessionDir = path.join(runtimeDir, sessionId);
    const metaPath = path.join(sessionDir, 'bridge_meta.json');

    if (!fs.existsSync(metaPath)) {
      return null;
    }

    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));

    // Try to load stage info from research manager
    const stateDir = path.join(cwd, '.gyoshu', 'state');
    const stateFiles = fs.existsSync(stateDir) ? fs.readdirSync(stateDir) : [];

    return {
      sessionId: meta.sessionId,
      reportTitle: meta.reportTitle || 'Unknown',
      created: meta.created,
      stages: [] // Would load from state files in production
    };
  } catch (error) {
    console.error('[research-continuation] Error reading session:', error);
    return null;
  }
}

/**
 * Load auto-loop state
 * @param {string} reportTitle - Research report title
 * @returns {Object|null}
 */
function loadAutoLoopState(reportTitle) {
  if (!reportTitle) return null;

  const cwd = process.cwd();
  const stateDir = path.join(cwd, '.gyoshu', 'state');
  const statePath = path.join(stateDir, `${sanitizeFilename(reportTitle)}.json`);

  if (!fs.existsSync(statePath)) {
    console.error('[research-continuation] No state file:', statePath);
    return null;
  }

  try {
    const state = JSON.parse(fs.readFileSync(statePath, 'utf8'));
    return state;
  } catch (error) {
    console.error('[research-continuation] Error loading state:', error);
    return null;
  }
}

/**
 * Check budget limits
 * @param {Object} state - Auto-loop state
 * @returns {Object}
 */
function checkBudgets(state) {
  const budgets = state.budgets || {};

  // Check cycle limit
  if (budgets.currentCycle >= budgets.maxCycles) {
    return {
      exceeded: true,
      reason: `Cycle limit reached (${budgets.currentCycle}/${budgets.maxCycles})`
    };
  }

  // Check tool call limit
  if (budgets.totalToolCalls >= budgets.maxToolCalls) {
    return {
      exceeded: true,
      reason: `Tool call limit reached (${budgets.totalToolCalls}/${budgets.maxToolCalls})`
    };
  }

  return { exceeded: false };
}

/**
 * Sanitize filename
 * @param {string} name
 * @returns {string}
 */
function sanitizeFilename(name) {
  return name
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .toLowerCase();
}
