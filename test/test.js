'use strict';

const assert = require('assert');
const {
  getSystemInfo,
  getCpuInfo,
  getMemoryInfo,
  getDiskInfo,
  getNetworkInfo,
  formatBytes,
  formatUptime,
  formatTable
} = require('../src');
const { execSafe, readFileSafe } = require('../src/utils');

console.log('Running comprehensive test suite for get-system-info...');

// Test 1: formatBytes edge cases
assert.strictEqual(formatBytes(0), '0 B');
assert.strictEqual(formatBytes(1024), '1.00 KB');
assert.strictEqual(formatBytes(1048576), '1.00 MB');
assert.strictEqual(formatBytes(1073741824), '1.00 GB');
assert.strictEqual(formatBytes(-50), 'N/A');
assert.strictEqual(formatBytes(null), 'N/A');
assert.strictEqual(formatBytes(undefined), 'N/A');
assert.strictEqual(formatBytes(NaN), 'N/A');
assert.strictEqual(formatBytes(Infinity), 'N/A');
assert.strictEqual(formatBytes('invalid'), 'N/A');
console.log('✔ formatBytes edge cases passed.');

// Test 2: formatUptime edge cases
assert.strictEqual(formatUptime(0), '0s');
assert.strictEqual(formatUptime(65), '1m 5s');
assert.strictEqual(formatUptime(3665), '1h 1m 5s');
assert.strictEqual(formatUptime(90065), '1d 1h 1m 5s');
assert.strictEqual(formatUptime(-10), '0s');
assert.strictEqual(formatUptime(null), '0s');
assert.strictEqual(formatUptime(undefined), '0s');
assert.strictEqual(formatUptime(NaN), '0s');
assert.strictEqual(formatUptime(Infinity), '0s');
console.log('✔ formatUptime edge cases passed.');

// Test 3: execSafe and readFileSafe fault tolerance
assert.strictEqual(execSafe('non_existent_command_12345'), '');
assert.strictEqual(execSafe(null), '');
assert.strictEqual(execSafe(undefined), '');
assert.strictEqual(readFileSafe('/non/existent/path/file.txt'), '');
assert.strictEqual(readFileSafe(null), '');
console.log('✔ execSafe and readFileSafe error handling passed.');

// Test 4: formatTable with missing or malformed inputs
assert.ok(formatTable(null).includes('Error'));
assert.ok(formatTable({}).includes('GET-SYSTEM-INFO'));
console.log('✔ formatTable resilience tests passed.');

// Test 5: getCpuInfo
const cpu = getCpuInfo();
assert.ok(cpu.model, 'CPU model must exist');
assert.ok(typeof cpu.logicalCores === 'number', 'Logical cores must be a number');
assert.ok(cpu.speed, 'Clock speed must exist');
console.log('✔ getCpuInfo passed.');

// Test 6: getMemoryInfo
const mem = getMemoryInfo();
assert.ok(typeof mem.totalBytes === 'number', 'Total bytes must be a number');
assert.ok(mem.totalFormatted, 'totalFormatted must be non-empty');
console.log('✔ getMemoryInfo passed.');

// Test 7: Full getSystemInfo schema validation
const info = getSystemInfo();
assert.ok(info.system, 'system object must exist');
assert.ok(info.system.hostName, 'hostName must exist');
assert.ok(info.system.osName, 'osName must exist');
assert.ok(info.hardware, 'hardware object must exist');
assert.ok(info.hardware.processor, 'processor object must exist');
assert.ok(info.hardware.memory, 'memory object must exist');
assert.ok(Array.isArray(info.hardware.graphics), 'graphics must be an array');
assert.ok(Array.isArray(info.storage), 'storage must be an array');
assert.ok(Array.isArray(info.network), 'network must be an array');
assert.ok(info.runtime, 'runtime object must exist');
console.log('✔ getSystemInfo full enterprise schema passed.');

console.log('All 7 test suites passed successfully!');
