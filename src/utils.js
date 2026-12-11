'use strict';

// Guarded requires: importing this module must never throw, even in
// runtimes where Node core modules are unavailable (browser, Electron
// renderer, restricted sandboxes). Callers degrade to empty results.
let execSync = null;
let fs = null;
try { ({ execSync } = require('child_process')); } catch { execSync = null; }
try { fs = require('fs'); } catch { fs = null; }

/**
 * Executes a shell command synchronously and safely without throwing or hanging.
 * Handles timeouts, permission errors, missing binaries, and buffer overflows.
 */
function execSafe(cmd, options = {}) {
  try {
    if (!cmd || typeof cmd !== 'string' || typeof execSync !== 'function') return '';
    const opts = (options && typeof options === 'object') ? options : {};
    const res = execSync(cmd, {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
      timeout: 3000,
      maxBuffer: 2 * 1024 * 1024, // 2MB max
      windowsHide: true,
      ...opts
    });
    if (res === null || res === undefined) return '';
    return String(res).trim();
  } catch {
    return '';
  }
}

/**
 * Safely reads a file on disk (specifically handling access errors, missing files, or procfs virtual files)
 */
function readFileSafe(filePath) {
  try {
    if (!filePath || typeof filePath !== 'string' || !fs || typeof fs.readFileSync !== 'function') return '';
    const content = fs.readFileSync(filePath, 'utf8');
    return (content === null || content === undefined) ? '' : String(content).trim();
  } catch {
    // Ignore read/permission errors (missing file, races, procfs quirks)
  }
  return '';
}

/**
 * Format bytes into human-readable binary units (B, KB, MB, GB, TB, PB)
 * Handles null, undefined, negative numbers, non-numbers, Infinity, NaN.
 */
function formatBytes(bytes) {
  if (typeof bytes === 'bigint') {
    if (bytes < 0n) return 'N/A';
    bytes = Number(bytes);
  }
  if (typeof bytes !== 'number' || isNaN(bytes) || !isFinite(bytes) || bytes < 0) {
    return 'N/A';
  }
  if (bytes === 0) return '0 B';
  const units = ['B', 'KB', 'MB', 'GB', 'TB', 'PB'];
  const i = Math.floor(Math.log(bytes) / Math.log(1024));
  const idx = Math.max(0, Math.min(i, units.length - 1));
  const val = (bytes / Math.pow(1024, idx)).toFixed(2);
  return `${val} ${units[idx]}`;
}

/**
 * Format seconds into human readable duration (d, h, m, s)
 * Handles negative, undefined, NaN, Infinity.
 */
function formatUptime(seconds) {
  if (typeof seconds === 'bigint') seconds = Number(seconds);
  if (typeof seconds !== 'number' || isNaN(seconds) || !isFinite(seconds) || seconds < 0) {
    return '0s';
  }
  const d = Math.floor(seconds / (3600 * 24));
  const h = Math.floor((seconds % (3600 * 24)) / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);

  const parts = [];
  if (d > 0) parts.push(`${d}d`);
  if (h > 0 || d > 0) parts.push(`${h}h`);
  if (m > 0 || h > 0 || d > 0) parts.push(`${m}m`);
  parts.push(`${s}s`);
  return parts.join(' ');
}

module.exports = {
  execSafe,
  readFileSafe,
  formatBytes,
  formatUptime
};
