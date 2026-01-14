/**
 * Marker Validator Hook
 *
 * Validates scientific markers in Python outputs and warns about missing evidence.
 * Enforces the "Finding Gating Rule" and other quality standards.
 *
 * Hook Type: PostToolUse
 * Priority: 30 (low - runs after capture for validation)
 * Filter: python_repl
 */

import fs from 'fs';
import path from 'path';

// Quality gate penalties
const PENALTIES = {
  FINDING_NO_CI: -30,
  FINDING_NO_EFFECT: -30,
  SIGNIFICANT_NO_PVALUE: -30,
  ML_NO_BASELINE: -20,
  ML_NO_CV: -25,
  CORRELATION_NO_VALUE: -20
};

// Validation thresholds
const PROXIMITY_LINES = 10; // Lines to search before [FINDING]

/**
 * Main hook handler
 * @param {Object} context - Hook context
 * @returns {Object|null}
 */
export default async function markerValidator(context) {
  const { tool, output, metadata = {} } = context;

  // Only validate python_repl outputs
  if (tool !== 'python_repl') {
    return null;
  }

  // Skip if not in research mode
  if (!metadata.researchMode) {
    return null;
  }

  // Parse output into lines
  const lines = output.split('\n');

  // Run validation checks
  const violations = [];
  violations.push(...validateFindings(lines));
  violations.push(...validateSignificanceClaims(lines));
  violations.push(...validateCorrelations(lines));
  violations.push(...validateMLMetrics(lines));

  // Calculate quality score
  const totalPenalty = violations.reduce((sum, v) => sum + Math.abs(v.penalty), 0);
  const qualityScore = Math.max(0, 100 - totalPenalty);

  // Determine status
  let status = 'SUCCESS';
  if (qualityScore < 60) {
    status = 'PARTIAL - Significant Quality Issues';
  } else if (qualityScore < 80) {
    status = 'PARTIAL - Some Findings Exploratory';
  } else if (qualityScore < 100) {
    status = 'PARTIAL - Minor Issues';
  }

  // Log validation results
  if (violations.length > 0) {
    console.error('[marker-validator] Quality violations detected:');
    violations.forEach(v => {
      console.error(`  - ${v.message} (${v.penalty} points)`);
    });
    console.error(`[marker-validator] Quality score: ${qualityScore}/100 (${status})`);

    // Generate warning message
    const warningMessage = generateWarningMessage(violations, qualityScore, status);
    console.error(warningMessage);
  } else {
    console.error('[marker-validator] All quality gates passed (100/100)');
  }

  return {
    metadata: {
      ...metadata,
      validationPassed: violations.length === 0,
      qualityScore,
      qualityStatus: status,
      violations
    }
  };
}

/**
 * Validate [FINDING] markers have required statistical evidence
 * @param {string[]} lines - Output lines
 * @returns {Array}
 */
function validateFindings(lines) {
  const violations = [];
  const findingPattern = /\[FINDING\]/;
  const ciPattern = /\[STAT:ci\]/;
  const effectPattern = /\[STAT:effect_size\]/;

  for (let i = 0; i < lines.length; i++) {
    if (findingPattern.test(lines[i])) {
      // Check PROXIMITY_LINES lines before for required markers
      const precedingLines = lines.slice(Math.max(0, i - PROXIMITY_LINES), i);
      const precedingText = precedingLines.join('\n');

      const hasCi = ciPattern.test(precedingText);
      const hasEffect = effectPattern.test(precedingText);

      if (!hasCi) {
        violations.push({
          line: i + 1,
          type: 'FINDING_NO_CI',
          message: `[FINDING] at line ${i + 1} missing [STAT:ci] within ${PROXIMITY_LINES} lines before`,
          penalty: PENALTIES.FINDING_NO_CI
        });
      }

      if (!hasEffect) {
        violations.push({
          line: i + 1,
          type: 'FINDING_NO_EFFECT',
          message: `[FINDING] at line ${i + 1} missing [STAT:effect_size] within ${PROXIMITY_LINES} lines before`,
          penalty: PENALTIES.FINDING_NO_EFFECT
        });
      }
    }
  }

  return violations;
}

/**
 * Validate "significant" claims have p-values
 * @param {string[]} lines
 * @returns {Array}
 */
function validateSignificanceClaims(lines) {
  const violations = [];
  const significantPattern = /\bsignificant(ly)?\b/i;
  const pvaluePattern = /p\s*[=<>]\s*[\d.]+/i;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Skip if it's a marker line (already validated)
    if (line.includes('[STAT:')) continue;

    if (significantPattern.test(line)) {
      // Check nearby lines for p-value
      const contextStart = Math.max(0, i - 3);
      const contextEnd = Math.min(lines.length, i + 3);
      const contextLines = lines.slice(contextStart, contextEnd);
      const context = contextLines.join(' ');

      if (!pvaluePattern.test(context)) {
        violations.push({
          line: i + 1,
          type: 'SIGNIFICANT_NO_PVALUE',
          message: `"Significant" claim at line ${i + 1} without p-value nearby`,
          penalty: PENALTIES.SIGNIFICANT_NO_PVALUE
        });
      }
    }
  }

  return violations;
}

/**
 * Validate correlation claims have r-values
 * @param {string[]} lines
 * @returns {Array}
 */
function validateCorrelations(lines) {
  const violations = [];
  const correlationPattern = /\bcorrelation\b/i;
  const rValuePattern = /r\s*=\s*[-\d.]+/i;
  const corrMarkerPattern = /\[CORR\]/;

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Skip if it has [CORR] marker
    if (corrMarkerPattern.test(line)) continue;

    if (correlationPattern.test(line)) {
      // Check nearby lines for r-value
      const contextStart = Math.max(0, i - 3);
      const contextEnd = Math.min(lines.length, i + 3);
      const contextLines = lines.slice(contextStart, contextEnd);
      const context = contextLines.join(' ');

      if (!rValuePattern.test(context) && !corrMarkerPattern.test(context)) {
        violations.push({
          line: i + 1,
          type: 'CORRELATION_NO_VALUE',
          message: `Correlation mentioned at line ${i + 1} without r-value`,
          penalty: PENALTIES.CORRELATION_NO_VALUE
        });
      }
    }
  }

  return violations;
}

/**
 * Validate ML metrics have baseline and cross-validation
 * @param {string[]} lines
 * @returns {Array}
 */
function validateMLMetrics(lines) {
  const violations = [];
  const output = lines.join('\n');

  // Check if this looks like ML output
  const hasMLMarkers = /\[METRIC:(accuracy|precision|recall|f1|auc)\]/.test(output);
  if (!hasMLMarkers) {
    return violations; // Not ML, skip
  }

  // Check for baseline
  const hasBaseline = /\[METRIC:baseline_/.test(output);
  if (!hasBaseline) {
    violations.push({
      type: 'ML_NO_BASELINE',
      message: 'ML metrics reported without baseline comparison',
      penalty: PENALTIES.ML_NO_BASELINE
    });
  }

  // Check for cross-validation
  const hasCv = /\[METRIC:cv_/.test(output);
  if (!hasCv) {
    violations.push({
      type: 'ML_NO_CV',
      message: 'ML metrics reported without cross-validation',
      penalty: PENALTIES.ML_NO_CV
    });
  }

  return violations;
}

/**
 * Generate warning message for user
 * @param {Array} violations
 * @param {number} qualityScore
 * @param {string} status
 * @returns {string}
 */
function generateWarningMessage(violations, qualityScore, status) {
  const lines = [
    '',
    '=' .repeat(70),
    'QUALITY VALIDATION REPORT',
    '=' .repeat(70),
    '',
    `Quality Score: ${qualityScore}/100`,
    `Status: ${status}`,
    '',
    'Violations:',
    ''
  ];

  // Group violations by type
  const grouped = {};
  violations.forEach(v => {
    if (!grouped[v.type]) {
      grouped[v.type] = [];
    }
    grouped[v.type].push(v);
  });

  // Format violations
  for (const [type, items] of Object.entries(grouped)) {
    lines.push(`${type} (${items[0].penalty} points each):`);
    items.forEach(v => {
      lines.push(`  - Line ${v.line || 'N/A'}: ${v.message}`);
    });
    lines.push('');
  }

  lines.push('Recommendations:');
  lines.push('');

  // Type-specific recommendations
  if (grouped.FINDING_NO_CI || grouped.FINDING_NO_EFFECT) {
    lines.push('- Add [STAT:ci] and [STAT:effect_size] BEFORE each [FINDING]');
  }

  if (grouped.SIGNIFICANT_NO_PVALUE) {
    lines.push('- Include p-values when claiming "significant" results');
  }

  if (grouped.ML_NO_BASELINE) {
    lines.push('- Report baseline metrics (e.g., dummy classifier)');
  }

  if (grouped.ML_NO_CV) {
    lines.push('- Use cross-validation to verify generalization');
  }

  lines.push('');
  lines.push('See CLAUDE.md for marker taxonomy and quality gates.');
  lines.push('=' .repeat(70));
  lines.push('');

  return lines.join('\n');
}
