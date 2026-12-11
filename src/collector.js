'use strict';

let os = {};
let fs = {};
try { os = require('os'); } catch { os = {}; }
try { fs = require('fs'); } catch { fs = {}; }
const { execSafe, readFileSafe, formatBytes, formatUptime } = require('./utils');
const {
  getWindowsPlatform,
  getWindowsGraphics,
  getWindowsDisplays,
  getWindowsAudio,
  getWindowsPhysicalDisks,
  getWindowsBattery,
  getDarwinPlatform,
  getDarwinGraphics,
  getDarwinDisplays,
  getDarwinAudio,
  getDarwinPhysicalDisks,
  getDarwinBattery,
  getLinuxPlatform,
  getLinuxGraphics,
  getLinuxDisplays,
  getLinuxAudio,
  getLinuxPhysicalDisks,
  getLinuxBattery,
  getGenericPlatform
} = require('./platforms');

/**
 * Enhanced CPU Details with Microarchitecture, Stepping, and Features
 */
function getCpuInfo() {
  let cpus = [];
  try {
    cpus = os.cpus() || [];
  } catch {
    cpus = [];
  }

  const firstCpu = (cpus.length > 0 && cpus[0] && typeof cpus[0] === 'object') ? cpus[0] : {};
  const model = firstCpu.model ? String(firstCpu.model).trim() : 'Unknown';
  const speed = firstCpu.speed ? `${firstCpu.speed} MHz` : 'Unknown';
  const logicalCores = cpus.length || 1;
  let physicalCores = logicalCores;
  let vendor = 'Unknown';
  let identifier = '';
  let stepping = '';
  let cacheL1 = 'N/A';
  let cacheL2 = 'N/A';
  let cacheL3 = 'N/A';

  const platform = process.platform;

  if (platform === 'win32') {
    try {
      const reg = execSafe('reg query "HKLM\\HARDWARE\\DESCRIPTION\\System\\CentralProcessor\\0"');
      if (reg) {
        const getRegVal = (name) => {
          const m = reg.match(new RegExp(`${name}\\s+REG_SZ\\s+(.+)`, 'i'));
          return m ? m[1].trim() : '';
        };
        const vendorVal = getRegVal('VendorIdentifier');
        const idVal = getRegVal('Identifier');
        if (vendorVal) vendor = vendorVal;
        if (idVal) identifier = idVal;
      }
    } catch {
      // Ignored
    }
  } else if (platform === 'darwin' || platform === 'freebsd' || platform === 'openbsd' || platform === 'netbsd' || platform === 'dragonfly') {
    try {
      vendor = execSafe('sysctl -n machdep.cpu.vendor') || (platform === 'darwin' ? 'Apple' : 'Unknown');
      identifier = execSafe('sysctl -n machdep.cpu.brand_string') || '';
      const pCores = execSafe('sysctl -n hw.physicalcpu');
      if (pCores && !isNaN(parseInt(pCores, 10))) physicalCores = parseInt(pCores, 10);
      const l1 = execSafe('sysctl -n hw.l1dcachesize');
      if (l1 && !isNaN(parseInt(l1, 10))) cacheL1 = formatBytes(parseInt(l1, 10));
      const l2 = execSafe('sysctl -n hw.l2cachesize');
      if (l2 && !isNaN(parseInt(l2, 10))) cacheL2 = formatBytes(parseInt(l2, 10));
      const l3 = execSafe('sysctl -n hw.l3cachesize');
      if (l3 && !isNaN(parseInt(l3, 10))) cacheL3 = formatBytes(parseInt(l3, 10));
    } catch {
      // Ignored
    }
  } else if (platform === 'linux') {
    try {
      const cpuinfo = readFileSafe('/proc/cpuinfo');
      if (cpuinfo) {
        const vendorMatch = cpuinfo.match(/vendor_id\s*:\s*(.+)/);
        if (vendorMatch && vendorMatch[1]) vendor = vendorMatch[1].trim();
        const coreMatch = cpuinfo.match(/cpu cores\s*:\s*(\d+)/);
        if (coreMatch && coreMatch[1]) physicalCores = parseInt(coreMatch[1], 10);
        const cacheMatch = cpuinfo.match(/cache size\s*:\s*(.+)/);
        if (cacheMatch && cacheMatch[1]) cacheL3 = cacheMatch[1].trim();
        const stepMatch = cpuinfo.match(/stepping\s*:\s*(\d+)/);
        if (stepMatch && stepMatch[1]) stepping = stepMatch[1].trim();
        const modelNum = cpuinfo.match(/model\s*:\s*(\d+)/);
        if (modelNum && modelNum[1]) identifier = `Family ${cpuinfo.match(/cpu family\s*:\s*(\d+)/)?.[1] || ''} Model ${modelNum[1]}`;
      }
    } catch {
      // Ignored
    }
  }

  let architecture = 'Unknown';
  let endianness = 'LE';
  try { if (os.arch && typeof os.arch === 'function') architecture = os.arch() || 'Unknown'; } catch { /* Ignored */ }
  try { if (os.endianness && typeof os.endianness === 'function') endianness = os.endianness() || 'LE'; } catch { /* Ignored */ }

  return {
    model,
    vendor,
    identifier: identifier || 'N/A',
    speed,
    logicalCores,
    physicalCores,
    architecture,
    endianness,
    cacheL1,
    cacheL2,
    cacheL3
  };
}

/**
 * Enhanced Memory Details with Available RAM & Swap
 */
function getMemoryInfo() {
  let total = 0;
  let free = 0;
  try {
    total = os.totalmem ? os.totalmem() : 0;
    free = os.freemem ? os.freemem() : 0;
  } catch {
    total = 0;
    free = 0;
  }

  const used = Math.max(0, total - free);
  const usePercent = total > 0 ? `${((used / total) * 100).toFixed(1)}%` : '0%';

  const mem = {
    totalBytes: total,
    freeBytes: free,
    usedBytes: used,
    totalFormatted: formatBytes(total),
    freeFormatted: formatBytes(free),
    usedFormatted: formatBytes(used),
    usePercent,
    swapTotal: 'N/A',
    swapFree: 'N/A',
    swapUsed: 'N/A'
  };

  if (process.platform === 'linux') {
    try {
      const meminfo = readFileSafe('/proc/meminfo');
      if (meminfo) {
        const swapTotalMatch = meminfo.match(/SwapTotal:\s+(\d+)\s+kB/);
        const swapFreeMatch = meminfo.match(/SwapFree:\s+(\d+)\s+kB/);
        if (swapTotalMatch && swapTotalMatch[1]) {
          const swTotal = parseInt(swapTotalMatch[1], 10) * 1024;
          const swFree = (swapFreeMatch && swapFreeMatch[1]) ? parseInt(swapFreeMatch[1], 10) * 1024 : 0;
          mem.swapTotal = formatBytes(swTotal);
          mem.swapFree = formatBytes(swFree);
          mem.swapUsed = formatBytes(Math.max(0, swTotal - swFree));
        }
      }
    } catch {
      // Ignored
    }
  } else if (process.platform === 'darwin' || process.platform === 'freebsd' || process.platform === 'openbsd' || process.platform === 'netbsd' || process.platform === 'dragonfly') {
    try {
      const swap = execSafe('sysctl -n vm.swapusage');
      if (swap) {
        const totalMatch = swap.match(/total\s*=\s*([0-9.]+M)/);
        const freeMatch = swap.match(/free\s*=\s*([0-9.]+M)/);
        if (totalMatch && totalMatch[1]) mem.swapTotal = totalMatch[1];
        if (freeMatch && freeMatch[1]) mem.swapFree = freeMatch[1];
      }
    } catch {
      // Ignored
    }
  }

  return mem;
}

/**
 * Enhanced Storage / Drive Details
 */
function getDiskInfo() {
  const drives = [];
  const platform = process.platform;

  if (platform === 'win32') {
    const letters = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('');
    for (const letter of letters) {
      const root = `${letter}:\\`;
      try {
        if (fs && typeof fs.existsSync === 'function' && fs.existsSync(root) && fs.statfsSync) {
          const stats = fs.statfsSync(root);
          if (stats && stats.blocks && stats.bsize) {
            const total = stats.bsize * stats.blocks;
            const free = stats.bsize * stats.bfree;
            const used = Math.max(0, total - free);
            if (total > 0) {
              drives.push({
                mount: root,
                type: 'Local Fixed Disk',
                totalBytes: total,
                freeBytes: free,
                usedBytes: used,
                totalFormatted: formatBytes(total),
                freeFormatted: formatBytes(free),
                usedFormatted: formatBytes(used),
                usePercent: `${((used / total) * 100).toFixed(1)}%`
              });
            }
          }
        }
      } catch {
        // Ignored
      }
    }
  } else {
    try {
      const df = execSafe('df -k -P');
      if (df) {
        const lines = df.split('\n').slice(1);
        for (const line of lines) {
          const parts = line.trim().split(/\s+/);
          if (parts.length >= 6) {
            const fsName = parts[0];
            const total = parseInt(parts[1], 10) * 1024;
            const used = parseInt(parts[2], 10) * 1024;
            const free = parseInt(parts[3], 10) * 1024;
            const mount = parts[parts.length - 1];

            if (fsName.startsWith('/dev/') || mount === '/' || mount.startsWith('/System/Volumes/Data') || mount.startsWith('/home') || mount.startsWith('/mnt') || mount.startsWith('/media')) {
              drives.push({
                mount,
                filesystem: fsName,
                totalBytes: total,
                freeBytes: free,
                usedBytes: used,
                totalFormatted: formatBytes(total),
                freeFormatted: formatBytes(free),
                usedFormatted: formatBytes(used),
                usePercent: total > 0 ? `${((used / total) * 100).toFixed(1)}%` : '0%'
              });
            }
          }
        }
      }
    } catch {
      // Ignored
    }

    if (drives.length === 0 && fs && fs.statfsSync) {
      try {
        const stats = fs.statfsSync('/');
        if (stats && stats.blocks && stats.bsize) {
          const total = stats.bsize * stats.blocks;
          const free = stats.bsize * stats.bfree;
          const used = Math.max(0, total - free);
          drives.push({
            mount: '/',
            totalBytes: total,
            freeBytes: free,
            usedBytes: used,
            totalFormatted: formatBytes(total),
            freeFormatted: formatBytes(free),
            usedFormatted: formatBytes(used),
            usePercent: total > 0 ? `${((used / total) * 100).toFixed(1)}%` : '0%'
          });
        }
      } catch {
        // Ignored
      }
    }
  }

  return drives;
}

/**
 * Enhanced Network Interfaces
 */
function getNetworkInfo() {
  const result = [];
  try {
    const interfaces = (os.networkInterfaces && os.networkInterfaces()) || {};
    for (const [name, addrs] of Object.entries(interfaces)) {
      if (!addrs || !Array.isArray(addrs)) continue;
      for (const addr of addrs) {
        if (!addr || addr.internal) continue;
        result.push({
          name,
          family: addr.family || 'IPv4',
          address: addr.address || '0.0.0.0',
          netmask: addr.netmask || '255.255.255.0',
          mac: addr.mac || '00:00:00:00:00:00',
          cidr: addr.cidr || 'N/A'
        });
      }
    }
  } catch {
    // Ignored
  }

  return result;
}

/**
 * Master Enterprise System Information Gatherer
 */
function getSystemInfo() {
  const platform = process.platform;
  const cpu = getCpuInfo();
  const memory = getMemoryInfo();
  const storage = getDiskInfo();
  const network = getNetworkInfo();

  let platformDetails = null;
  let graphics = [];
  let displays = [];
  let audio = [];
  let physicalDisks = [];
  let battery = null;
  let osName = (os.type && os.type()) || 'Unknown OS';
  let systemManufacturer = 'Unknown';
  let systemModel = 'Unknown';
  let biosVersion = 'Unknown';

  try {
    if (platform === 'win32') {
      platformDetails = getWindowsPlatform();
      graphics = getWindowsGraphics();
      displays = getWindowsDisplays();
      audio = getWindowsAudio();
      physicalDisks = getWindowsPhysicalDisks();
      battery = getWindowsBattery();

      const osVerStr = (os.version && typeof os.version === 'function') ? os.version() : '';
      osName = osVerStr || `${platformDetails.osName} ${platformDetails.osVersion || ''} (Build ${platformDetails.osBuild || (os.release && os.release()) || ''})`.trim();
      systemManufacturer = platformDetails.systemManufacturer;
      systemModel = platformDetails.systemModel;
      biosVersion = `${platformDetails.biosVersion} (${platformDetails.biosDate || 'N/A'})`.trim();
    } else if (platform === 'darwin') {
      platformDetails = getDarwinPlatform();
      graphics = getDarwinGraphics();
      displays = getDarwinDisplays();
      audio = getDarwinAudio();
      physicalDisks = getDarwinPhysicalDisks();
      battery = getDarwinBattery();
      osName = `macOS ${platformDetails.osVersion || (os.release && os.release()) || ''} (Build ${platformDetails.osBuild || 'N/A'})`;
      systemManufacturer = 'Apple Inc.';
      systemModel = platformDetails.modelIdentifier || 'Mac';
      biosVersion = 'Apple EFI Firmware';
    } else if (platform === 'linux') {
      platformDetails = getLinuxPlatform();
      graphics = getLinuxGraphics();
      displays = getLinuxDisplays();
      audio = getLinuxAudio();
      physicalDisks = getLinuxPhysicalDisks();
      battery = getLinuxBattery();
      osName = platformDetails.prettyName || `${platformDetails.distro} ${platformDetails.distroVersion || ''} (Kernel ${(os.release && os.release()) || ''})`.trim();
      systemManufacturer = platformDetails.systemManufacturer || 'Generic Linux PC';
      systemModel = platformDetails.systemModel || 'Generic System';
      biosVersion = platformDetails.biosVersion ? `${platformDetails.biosVersion} (${platformDetails.biosDate || 'N/A'})` : 'N/A';
    } else {
      // BSD and any other platform: best-effort generic Unix collection.
      platformDetails = getGenericPlatform();
      try { graphics = getLinuxGraphics(); } catch { graphics = []; }
      try { displays = getLinuxDisplays(); } catch { displays = []; }
      try { audio = getLinuxAudio(); } catch { audio = []; }
      try { physicalDisks = getLinuxPhysicalDisks(); } catch { physicalDisks = []; }
      try { battery = getLinuxBattery(); } catch { battery = null; }
      osName = platformDetails.prettyName || `${platformDetails.distro} ${(os.release && typeof os.release === 'function' && os.release()) || ''}`.trim();
      systemManufacturer = platformDetails.systemManufacturer || 'Unknown';
      systemModel = platformDetails.systemModel || 'Unknown';
      biosVersion = platformDetails.biosVersion || 'N/A';
    }
  } catch {
    // Fail-safe protection
  }

  let loadAvg = ['0.00', '0.00', '0.00'];
  try {
    if (os.loadavg && typeof os.loadavg === 'function') {
      const raw = os.loadavg();
      if (Array.isArray(raw)) {
        loadAvg = [raw[0], raw[1], raw[2]].map(v => (typeof v === 'number' && !isNaN(v)) ? v.toFixed(2) : '0.00');
      }
    }
  } catch {
    // Ignored
  }

  let currentUser = 'Unknown';
  let userHome = '';
  try {
    const u = os.userInfo && os.userInfo();
    if (u) {
      currentUser = u.username || process.env.USERNAME || process.env.USER || 'Unknown';
      userHome = u.homedir || os.homedir() || '';
    }
  } catch {
    currentUser = process.env.USERNAME || process.env.USER || 'Unknown';
    userHome = process.env.USERPROFILE || process.env.HOME || '';
  }

  let systemLocale = 'en-US';
  let timeZone = 'UTC';
  try {
    if (Intl && Intl.DateTimeFormat) {
      const ro = Intl.DateTimeFormat().resolvedOptions();
      systemLocale = ro.locale || systemLocale;
      timeZone = ro.timeZone || timeZone;
    }
  } catch {
    // Ignored
  }

  let uptimeSec = 0;
  try {
    uptimeSec = os.uptime ? os.uptime() : 0;
  } catch {
    uptimeSec = 0;
  }

  // Detect execution engine (Node.js, Bun, Deno, Electron)
  let runtimeEngine = 'Node.js';
  let engineVersion = process.version || '';
  if (typeof Bun !== 'undefined') {
    runtimeEngine = 'Bun';
    engineVersion = Bun.version || engineVersion;
  } else if (typeof Deno !== 'undefined') {
    runtimeEngine = 'Deno';
    engineVersion = Deno.version?.deno || engineVersion;
  } else if (process.versions?.electron) {
    runtimeEngine = 'Electron';
    engineVersion = process.versions.electron;
  }

  let memUsage = { heapUsed: 0, heapTotal: 0, external: 0, rss: 0 };
  try {
    if (process.memoryUsage && typeof process.memoryUsage === 'function') {
      memUsage = process.memoryUsage() || memUsage;
    }
  } catch {
    // Ignored
  }

  let osMachine = '';
  try {
    if (os.machine && typeof os.machine === 'function') osMachine = os.machine();
    else if (os.arch && typeof os.arch === 'function') osMachine = os.arch();
  } catch {
    osMachine = '';
  }

  return {
    system: {
      hostName: (os.hostname && os.hostname()) || 'localhost',
      osName,
      osType: (os.type && os.type()) || 'Unknown',
      osPlatform: (os.platform && os.platform()) || process.platform,
      osRelease: (os.release && os.release()) || '',
      osArchitecture: (os.arch && os.arch()) || '',
      osMachine,
      systemManufacturer,
      systemModel,
      biosVersion,
      systemLocale,
      timeZone,
      uptime: formatUptime(uptimeSec),
      uptimeSeconds: uptimeSec,
      loadAverage: `${loadAvg[0]}, ${loadAvg[1]}, ${loadAvg[2]} (1m, 5m, 15m)`,
      currentUser,
      userHome
    },
    hardware: {
      processor: cpu,
      memory,
      graphics,
      displays,
      audio,
      physicalDisks,
      battery
    },
    storage,
    network,
    platformSpecific: platformDetails,
    runtime: {
      engine: runtimeEngine,
      engineVersion,
      nodeVersion: process.version || '',
      v8Version: (process.versions && process.versions.v8) || '',
      pid: process.pid || 0,
      execPath: process.execPath || '',
      rssMemory: formatBytes(memUsage.rss),
      heapUsed: formatBytes(memUsage.heapUsed),
      heapTotal: formatBytes(memUsage.heapTotal),
      externalMemory: formatBytes(memUsage.external)
    },
    timestamp: new Date().toISOString()
  };
}

module.exports = {
  getSystemInfo,
  getCpuInfo,
  getMemoryInfo,
  getDiskInfo,
  getNetworkInfo
};
