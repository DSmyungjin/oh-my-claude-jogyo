/**
 * Session Cleanup Hook
 *
 * Cleans up Python bridge processes and temporary files when Claude Code session ends.
 * Ensures no zombie processes or lingering sockets.
 *
 * Hook Type: SessionEnd
 * Priority: 100 (high - critical cleanup)
 */

import fs from 'fs';
import path from 'path';
import { execSync } from 'child_process';

// Session directory pattern (12-char hex)
const SESSION_DIR_PATTERN = /^[0-9a-f]{12}$/;

/**
 * Main hook handler
 * @param {Object} context - Hook context
 * @returns {Promise<void>}
 */
export default async function sessionCleanup(context) {
  console.error('[session-cleanup] Starting cleanup...');

  try {
    // 1. Kill all Python bridge processes
    await killAllBridges();

    // 2. Clean up socket files
    await cleanupSockets();

    // 3. Clean up lock files
    await cleanupLocks();

    // 4. Optionally clean up runtime directory
    const settings = loadSettings();
    if (settings?.cleanup?.remove_runtime_on_exit) {
      await cleanupRuntimeDir();
    }

    console.error('[session-cleanup] Cleanup completed successfully');
  } catch (error) {
    console.error('[session-cleanup] Cleanup error:', error.message);
    // Don't throw - cleanup is best-effort
  }

  return null;
}

/**
 * Kill all Python bridge processes
 */
async function killAllBridges() {
  const cwd = process.cwd();
  const runtimeDir = path.join(cwd, '.gyoshu', 'runtime');

  if (!fs.existsSync(runtimeDir)) {
    console.error('[session-cleanup] No runtime directory found');
    return;
  }

  try {
    const entries = fs.readdirSync(runtimeDir, { withFileTypes: true });
    const sessionDirs = entries.filter(
      entry => entry.isDirectory() && SESSION_DIR_PATTERN.test(entry.name)
    );

    console.error(`[session-cleanup] Found ${sessionDirs.length} session(s)`);

    for (const entry of sessionDirs) {
      await killBridgeForSession(path.join(runtimeDir, entry.name));
    }
  } catch (error) {
    console.error('[session-cleanup] Error killing bridges:', error.message);
  }
}

/**
 * Kill bridge for a specific session
 * @param {string} sessionDir - Session directory path
 */
async function killBridgeForSession(sessionDir) {
  const metaPath = path.join(sessionDir, 'bridge_meta.json');

  if (!fs.existsSync(metaPath)) {
    console.error(`[session-cleanup] No meta file in ${sessionDir}`);
    return;
  }

  try {
    const meta = JSON.parse(fs.readFileSync(metaPath, 'utf8'));
    const { pid, socketPath } = meta;

    // Verify process is still running
    if (isProcessAlive(pid)) {
      console.error(`[session-cleanup] Killing bridge process ${pid}`);

      try {
        process.kill(pid, 'SIGTERM');

        // Wait a bit, then force kill if needed
        await sleep(500);

        if (isProcessAlive(pid)) {
          console.error(`[session-cleanup] Force killing ${pid}`);
          process.kill(pid, 'SIGKILL');
        }
      } catch (killError) {
        console.error(`[session-cleanup] Error killing ${pid}:`, killError.message);
      }
    }

    // Clean up socket file
    if (socketPath && fs.existsSync(socketPath)) {
      try {
        const stat = fs.lstatSync(socketPath);
        if (stat.isSocket()) {
          fs.unlinkSync(socketPath);
          console.error(`[session-cleanup] Removed socket: ${socketPath}`);
        }
      } catch (socketError) {
        console.error(`[session-cleanup] Error removing socket:`, socketError.message);
      }
    }

    // Remove meta file
    fs.unlinkSync(metaPath);
    console.error(`[session-cleanup] Removed meta file: ${metaPath}`);

  } catch (error) {
    console.error(`[session-cleanup] Error processing ${sessionDir}:`, error.message);
  }
}

/**
 * Check if process is alive
 * @param {number} pid - Process ID
 * @returns {boolean}
 */
function isProcessAlive(pid) {
  try {
    process.kill(pid, 0);
    return true;
  } catch (error) {
    return false;
  }
}

/**
 * Clean up orphaned socket files
 */
async function cleanupSockets() {
  const cwd = process.cwd();
  const runtimeDir = path.join(cwd, '.gyoshu', 'runtime');

  if (!fs.existsSync(runtimeDir)) {
    return;
  }

  try {
    const entries = fs.readdirSync(runtimeDir, { withFileTypes: true });
    const sessionDirs = entries.filter(
      entry => entry.isDirectory() && SESSION_DIR_PATTERN.test(entry.name)
    );

    for (const entry of sessionDirs) {
      const sessionDir = path.join(runtimeDir, entry.name);
      const sockPath = path.join(sessionDir, 'gyoshu.sock');

      if (fs.existsSync(sockPath)) {
        try {
          const stat = fs.lstatSync(sockPath);
          if (stat.isSocket()) {
            fs.unlinkSync(sockPath);
            console.error(`[session-cleanup] Removed orphaned socket: ${sockPath}`);
          }
        } catch (error) {
          console.error(`[session-cleanup] Error removing socket ${sockPath}:`, error.message);
        }
      }
    }
  } catch (error) {
    console.error('[session-cleanup] Error cleaning sockets:', error.message);
  }
}

/**
 * Clean up lock files
 */
async function cleanupLocks() {
  const cwd = process.cwd();
  const locksDir = path.join(cwd, '.gyoshu', 'runtime', 'locks');

  if (!fs.existsSync(locksDir)) {
    return;
  }

  try {
    const lockFiles = fs.readdirSync(locksDir);

    for (const lockFile of lockFiles) {
      const lockPath = path.join(locksDir, lockFile);

      try {
        // Check if lock is stale
        const stat = fs.statSync(lockPath);
        const age = Date.now() - stat.mtimeMs;

        // Remove locks older than 1 hour
        if (age > 3600000) {
          fs.unlinkSync(lockPath);
          console.error(`[session-cleanup] Removed stale lock: ${lockFile}`);
        }
      } catch (error) {
        console.error(`[session-cleanup] Error checking lock ${lockFile}:`, error.message);
      }
    }
  } catch (error) {
    console.error('[session-cleanup] Error cleaning locks:', error.message);
  }
}

/**
 * Clean up runtime directory
 */
async function cleanupRuntimeDir() {
  const cwd = process.cwd();
  const runtimeDir = path.join(cwd, '.gyoshu', 'runtime');

  if (!fs.existsSync(runtimeDir)) {
    return;
  }

  console.error('[session-cleanup] Removing runtime directory...');

  try {
    // Use recursive removal
    fs.rmSync(runtimeDir, { recursive: true, force: true });
    console.error('[session-cleanup] Runtime directory removed');
  } catch (error) {
    console.error('[session-cleanup] Error removing runtime dir:', error.message);
  }
}

/**
 * Sleep utility
 * @param {number} ms - Milliseconds
 */
function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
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
