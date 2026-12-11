'use strict';

const assert = require('assert');
const path = require('path');
const fs = require('fs');
const { execSync } = require('child_process');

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

// Professional ANSI color formatter
const colors = {
  reset: '\x1b[0m',
  bold: '\x1b[1m',
  green: '\x1b[32m',
  red: '\x1b[31m',
  yellow: '\x1b[33m',
  cyan: '\x1b[36m',
  dim: '\x1b[2m',
  magenta: '\x1b[35m'
};

let passedCount = 0;
let failedCount = 0;
const results = [];
const startTime = Date.now();

function suite(name, fn) {
  console.log(`\n${colors.cyan}${colors.bold}● Suite: ${name}${colors.reset}`);
  fn();
}

function test(description, fn) {
  const t0 = process.hrtime.bigint();
  try {
    fn();
    const t1 = process.hrtime.bigint();
    const ms = (Number(t1 - t0) / 1e6).toFixed(2);
    passedCount++;
    console.log(`  ${colors.green}✔ PASS${colors.reset} ${description} ${colors.dim}(${ms}ms)${colors.reset}`);
    results.push({ description, status: 'PASS', time: ms });
  } catch (err) {
    failedCount++;
    console.log(`  ${colors.red}✖ FAIL${colors.reset} ${description}`);
    console.error(`    ${colors.red}${err.message}${colors.reset}`);
    results.push({ description, status: 'FAIL', error: err.message });
  }
}

console.log(`${colors.bold}${colors.magenta}======================================================================${colors.reset}`);
console.log(`${colors.bold}             GET-SYSTEM-INFO ENTERPRISE TEST HARNESS                  ${colors.reset}`);
console.log(`${colors.dim}  Node: ${process.version} | Platform: ${process.platform} | Arch: ${process.arch}${colors.reset}`);
console.log(`${colors.bold}${colors.magenta}======================================================================${colors.reset}`);

// -----------------------------------------------------------------------------
// SUITE 1: Utility & Math Functions
// -----------------------------------------------------------------------------
suite('Utility & Formatters', () => {
  test('formatBytes: converts exact byte boundaries correctly', () => {
    assert.strictEqual(formatBytes(0), '0 B');
    assert.strictEqual(formatBytes(1024), '1.00 KB');
    assert.strictEqual(formatBytes(1048576), '1.00 MB');
    assert.strictEqual(formatBytes(1073741824), '1.00 GB');
    assert.strictEqual(formatBytes(1099511627776), '1.00 TB');
    assert.strictEqual(formatBytes(536870912), '512.00 MB');
  });

  test('formatBytes: accepts bigint byte counts', () => {
    assert.strictEqual(formatBytes(1024n), '1.00 KB');
    assert.strictEqual(formatBytes(-1n), 'N/A');
  });

  test('formatBytes: handles corrupted, negative and non-numeric inputs gracefully', () => {
    assert.strictEqual(formatBytes(-1), 'N/A');
    assert.strictEqual(formatBytes(-1000), 'N/A');
    assert.strictEqual(formatBytes(null), 'N/A');
    assert.strictEqual(formatBytes(undefined), 'N/A');
    assert.strictEqual(formatBytes(NaN), 'N/A');
    assert.strictEqual(formatBytes(Infinity), 'N/A');
    assert.strictEqual(formatBytes('invalid_string'), 'N/A');
    assert.strictEqual(formatBytes({}), 'N/A');
  });

  test('formatUptime: formats seconds into human duration strings', () => {
    assert.strictEqual(formatUptime(0), '0s');
    assert.strictEqual(formatUptime(45), '45s');
    assert.strictEqual(formatUptime(65), '1m 5s');
    assert.strictEqual(formatUptime(3665), '1h 1m 5s');
    assert.strictEqual(formatUptime(90065), '1d 1h 1m 5s');
    assert.strictEqual(formatUptime(172800), '2d 0h 0m 0s');
  });

  test('formatUptime: handles non-positive and invalid inputs', () => {
    assert.strictEqual(formatUptime(-10), '0s');
    assert.strictEqual(formatUptime(null), '0s');
    assert.strictEqual(formatUptime(undefined), '0s');
    assert.strictEqual(formatUptime(NaN), '0s');
    assert.strictEqual(formatUptime('invalid'), '0s');
  });

  test('execSafe: returns empty string on non-existent command without throwing', () => {
    const res = execSafe('__invalid_cmd_never_exists_12345__');
    assert.strictEqual(res, '');
  });

  test('execSafe: returns valid output for system echo', () => {
    const res = execSafe(process.platform === 'win32' ? 'cmd /c echo test_ok' : 'echo test_ok');
    assert.strictEqual(res, 'test_ok');
  });

  test('readFileSafe: returns empty string on missing file without throwing', () => {
    const res = readFileSafe('/non/existent/path/file_never_exists.txt');
    assert.strictEqual(res, '');
  });

  test('readFileSafe: reads existing project files successfully', () => {
    const pkgPath = path.resolve(__dirname, '../package.json');
    const content = readFileSafe(pkgPath);
    assert.ok(content.includes('"name": "get-system-info"'));
  });
});

// -----------------------------------------------------------------------------
// SUITE 2: Core Hardware & OS Telemetry Collectors
// -----------------------------------------------------------------------------
suite('Telemetry Collectors', () => {
  test('getCpuInfo: retrieves CPU model, architecture, cores and speed', () => {
    const cpu = getCpuInfo();
    assert.ok(cpu.model && typeof cpu.model === 'string', 'CPU model must be a non-empty string');
    assert.ok(typeof cpu.logicalCores === 'number' && cpu.logicalCores >= 1, 'Logical cores must be >= 1');
    assert.ok(typeof cpu.physicalCores === 'number' && cpu.physicalCores >= 1, 'Physical cores must be >= 1');
    assert.ok(cpu.speed && typeof cpu.speed === 'string', 'Clock speed must be present');
    assert.ok(cpu.architecture && typeof cpu.architecture === 'string', 'Architecture must be present');
  });

  test('getMemoryInfo: calculates total, used, free RAM and percentages', () => {
    const mem = getMemoryInfo();
    assert.ok(mem.totalBytes > 0, 'Total bytes must be > 0');
    assert.ok(mem.freeBytes >= 0, 'Free bytes must be >= 0');
    assert.ok(mem.usedBytes >= 0, 'Used bytes must be >= 0');
    assert.ok(mem.totalFormatted.includes('GB') || mem.totalFormatted.includes('MB'), 'Total memory must be formatted');
    assert.ok(mem.usePercent.endsWith('%'), 'Usage percent must end with %');
  });

  test('getDiskInfo: returns an array of mounted drives and volumes', () => {
    const disks = getDiskInfo();
    assert.ok(Array.isArray(disks), 'Storage drives must be an array');
    if (disks.length > 0) {
      const d = disks[0];
      assert.ok(d.mount, 'Mount path must be defined');
      assert.ok(d.totalBytes > 0, 'Total bytes must be > 0');
      assert.ok(d.totalFormatted, 'Total formatted must exist');
    }
  });

  test('Platform helpers: generic fallback and exports never throw', () => {
    const api = require('../src');
    assert.strictEqual(typeof api.getGenericPlatform, 'function');
    assert.strictEqual(typeof api.getWindowsDisplays, 'function');
    assert.strictEqual(typeof api.getDarwinPhysicalDisks, 'function');
    assert.strictEqual(typeof api.getLinuxDisplays, 'function');
    const generic = api.getGenericPlatform();
    assert.ok(generic && typeof generic === 'object' && generic.kernelVersion !== undefined);
  });

  test('getNetworkInfo: enumerates active non-loopback network interfaces', () => {
    const nets = getNetworkInfo();
    assert.ok(Array.isArray(nets), 'Network interfaces must be an array');
    if (nets.length > 0) {
      const net = nets[0];
      assert.ok(net.name, 'Interface name must exist');
      assert.ok(net.family, 'Interface family (IPv4/IPv6) must exist');
      assert.ok(net.address, 'IP address must exist');
    }
  });
});

// -----------------------------------------------------------------------------
// SUITE 3: Master System Information Schema Verification
// -----------------------------------------------------------------------------
suite('Master System Schema (getSystemInfo)', () => {
  const info = getSystemInfo();

  test('Schema: system node contains all mandatory properties', () => {
    assert.ok(info.system, 'system node must exist');
    assert.ok(info.system.hostName, 'hostName must exist');
    assert.ok(info.system.osName, 'osName must exist');
    assert.ok(info.system.osPlatform, 'osPlatform must exist');
    assert.ok(info.system.osArchitecture, 'osArchitecture must exist');
    assert.ok(info.system.systemManufacturer, 'systemManufacturer must exist');
    assert.ok(info.system.systemModel, 'systemModel must exist');
    assert.ok(info.system.biosVersion, 'biosVersion must exist');
    assert.ok(info.system.uptime, 'uptime must exist');
  });

  test('Schema: hardware node contains processor, memory, graphics, displays, audio, disks', () => {
    assert.ok(info.hardware, 'hardware node must exist');
    assert.ok(info.hardware.processor, 'processor node must exist');
    assert.ok(info.hardware.memory, 'memory node must exist');
    assert.ok(Array.isArray(info.hardware.graphics), 'graphics must be an array');
    assert.ok(Array.isArray(info.hardware.displays), 'displays must be an array');
    assert.ok(Array.isArray(info.hardware.audio), 'audio must be an array');
    assert.ok(Array.isArray(info.hardware.physicalDisks), 'physicalDisks must be an array');
  });

  test('Schema: runtime node contains engine, PID, executable and memory stats', () => {
    assert.ok(info.runtime, 'runtime node must exist');
    assert.ok(info.runtime.engine, 'runtime.engine must exist');
    assert.ok(typeof info.runtime.pid === 'number', 'runtime.pid must be a number');
    assert.ok(info.runtime.execPath, 'runtime.execPath must exist');
    assert.ok(info.runtime.heapUsed, 'runtime.heapUsed must exist');
  });

  test('Schema: ISO 8601 timestamp is valid', () => {
    assert.ok(info.timestamp, 'timestamp must exist');
    const parsed = new Date(info.timestamp);
    assert.ok(!isNaN(parsed.getTime()), 'Timestamp must parse to a valid date');
  });
});

// -----------------------------------------------------------------------------
// SUITE 4: CLI Execution & Output Modes
// -----------------------------------------------------------------------------
suite('CLI End-to-End Execution', () => {
  const cliPath = path.resolve(__dirname, '../bin/cli.js');

  test('CLI: --version returns package version string', () => {
    const out = execSync(`node "${cliPath}" --version`, { encoding: 'utf8' }).trim();
    assert.ok(out.startsWith('get-system-info v'));
  });

  test('CLI: --help displays command options and flags', () => {
    const out = execSync(`node "${cliPath}" --help`, { encoding: 'utf8' }).trim();
    assert.ok(out.includes('USAGE:'));
    assert.ok(out.includes('--json'));
    assert.ok(out.includes('--compact'));
    assert.ok(out.includes('--output'));
  });

  test('CLI: --json returns valid, parseable JSON payload', () => {
    const out = execSync(`node "${cliPath}" --json`, { encoding: 'utf8' }).trim();
    const parsed = JSON.parse(out);
    assert.ok(parsed.system && parsed.hardware && parsed.runtime);
  });

  test('CLI: --json --compact returns minified single-line JSON', () => {
    const out = execSync(`node "${cliPath}" --json --compact`, { encoding: 'utf8' }).trim();
    assert.ok(!out.includes('\n'), 'Compact JSON must be a single line');
    const parsed = JSON.parse(out);
    assert.ok(parsed.system.hostName);
  });

  test('CLI: default execution outputs stylized table', () => {
    const out = execSync(`node "${cliPath}"`, { encoding: 'utf8' }).trim();
    assert.ok(out.includes('GET-SYSTEM-INFO'));
    assert.ok(out.includes('SYSTEM OVERVIEW'));
    assert.ok(out.includes('PROCESSOR (CPU)'));
  });

  test('CLI: --output=<file> and combined -jc flags write compact JSON', () => {
    const tmpFile = path.resolve(__dirname, 'tmp_compact.json');
    try {
      execSync(`node "${cliPath}" -jc --output="${tmpFile}"`, { encoding: 'utf8' });
      assert.ok(fs.existsSync(tmpFile), 'Exported file must exist on disk');
      const content = fs.readFileSync(tmpFile, 'utf8').trim();
      assert.ok(!content.includes('\n'), 'Compact JSON must be a single line');
      const parsed = JSON.parse(content);
      assert.ok(parsed.system && parsed.system.hostName, 'Compact JSON must parse with system.hostName');
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });

  test('CLI: --output exports report to disk and cleans up', () => {
    const tmpFile = path.resolve(__dirname, 'tmp_report.txt');
    try {
      execSync(`node "${cliPath}" --output "${tmpFile}"`, { encoding: 'utf8' });
      assert.ok(fs.existsSync(tmpFile), 'Exported file must exist on disk');
      const content = fs.readFileSync(tmpFile, 'utf8');
      assert.ok(content.includes('GET-SYSTEM-INFO'));
      assert.ok(!content.includes('\x1b['), 'Exported text file must have ANSI colors stripped');
    } finally {
      if (fs.existsSync(tmpFile)) fs.unlinkSync(tmpFile);
    }
  });
});

// -----------------------------------------------------------------------------
// SUITE 5: Resilience & Formatter Fault Tolerance
// -----------------------------------------------------------------------------
suite('Resilience & Fault Tolerance', () => {
  test('formatTable: handles null input without throwing', () => {
    const res = formatTable(null);
    assert.ok(res.includes('Error'));
  });

  test('formatTable: handles empty object input without throwing', () => {
    const res = formatTable({});
    assert.ok(res.includes('GET-SYSTEM-INFO'));
  });

  test('formatTable: handles null/malformed entries in arrays without throwing', () => {
    const malformed = {
      system: { osPlatform: 'win32' },
      hardware: {
        processor: {},
        memory: {},
        graphics: [null, 'x', { model: 'GPU' }],
        displays: [null],
        audio: [null],
        physicalDisks: [null],
        battery: null
      },
      storage: [null],
      network: [null],
      runtime: { pid: {}, engineVersion: 42 }
    };
    const res = formatTable(malformed);
    assert.ok(typeof res === 'string' && res.includes('GET-SYSTEM-INFO'));
    assert.ok(res.includes('GPU'));
  });

  test('formatTable: handles partially populated object with missing nested fields', () => {
    const partial = {
      system: { hostName: 'test-host' },
      hardware: { processor: {} }
    };
    const res = formatTable(partial);
    assert.ok(res.includes('test-host'));
  });
});

// -----------------------------------------------------------------------------
// SUMMARY & EXIT
// -----------------------------------------------------------------------------
const duration = ((Date.now() - startTime) / 1000).toFixed(2);
console.log(`\n${colors.bold}${colors.magenta}======================================================================${colors.reset}`);
console.log(`${colors.bold}TEST RESULTS: ${passedCount} passed, ${failedCount} failed (${duration}s)${colors.reset}`);
console.log(`${colors.bold}${colors.magenta}======================================================================${colors.reset}`);

if (failedCount > 0) {
  process.exit(1);
} else {
  console.log(`\n${colors.green}${colors.bold}✔ ALL TEST SUITES PASSED PROFESSIONALLY!${colors.reset}\n`);
  process.exit(0);
}
