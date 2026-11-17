'use strict';

const os = require('os');
const fs = require('fs');
const { execSafe, readFileSafe, formatBytes, formatUptime } = require('./utils');
const {
  getWindowsPlatform,
  getWindowsGraphics,
  getWindowsBattery,
  getDarwinPlatform,
  getDarwinGraphics,
  getDarwinBattery,
  getLinuxPlatform,
  getLinuxGraphics,
  getLinuxBattery
} = require('./platforms');

/**
 * Enhanced CPU Details
 */
function getCpuInfo() {
  let cpus = [];
  try {
    cpus = os.cpus() || [];
  } catch {
    cpus = [];
  }

  const model = (cpus.length > 0 && cpus[0].model) ? cpus[0].model.trim() : 'Unknown';
  const speed = (cpus.length > 0 && cpus[0].speed) ? `${cpus[0].speed} MHz` : 'Unknown';
  const logicalCores = cpus.length || 1;
  let physicalCores = logicalCores;
  let vendor = 'Unknown';
  let cacheL2 = 'N/A';
  let cacheL3 = 'N/A';

  const platform = process.platform;

  if (platform === 'win32') {
    try {
      const reg = execSafe('reg query "HKLM\\HARDWARE\\DESCRIPTION\\System\\CentralProcessor\\0"');
      if (reg) {
        const vendorMatch = reg.match(/VendorIdentifier\s+REG_SZ\s+(.+)/i);
        if (vendorMatch && vendorMatch[1]) vendor = vendorMatch[1].trim();
      }
    } catch {
      // Ignored
    }
  } else if (platform === 'darwin') {
    try {
      vendor = execSafe('sysctl -n machdep.cpu.vendor') || 'Apple';
      const pCores = execSafe('sysctl -n hw.physicalcpu');
      if (pCores && !isNaN(parseInt(pCores, 10))) physicalCores = parseInt(pCores, 10);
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
      }
    } catch {
      // Ignored
    }
  }

  return {
    model,
    vendor,
    speed,
    logicalCores,
    physicalCores,
    architecture: (os.arch && os.arch()) || 'Unknown',
    endianness: (os.endianness && os.endianness()) || 'LE',
    cacheL2,
    cacheL3
  };
}

/**
 * Enhanced Memory Details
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
    swapFree: 'N/A'
  };

  if (process.platform === 'linux') {
    try {
      const meminfo = readFileSafe('/proc/meminfo');
      if (meminfo) {
        const swapTotalMatch = meminfo.match(/SwapTotal:\s+(\d+)\s+kB/);
        const swapFreeMatch = meminfo.match(/SwapFree:\s+(\d+)\s+kB/);
        if (swapTotalMatch && swapTotalMatch[1]) mem.swapTotal = formatBytes(parseInt(swapTotalMatch[1], 10) * 1024);
        if (swapFreeMatch && swapFreeMatch[1]) mem.swapFree = formatBytes(parseInt(swapFreeMatch[1], 10) * 1024);
      }
    } catch {
      // Ignored
    }
  } else if (process.platform === 'darwin') {
    try {
      const swap = execSafe('sysctl -n vm.swapusage');
      if (swap) {
        const totalMatch = swap.match(/total\s*=\s*([0-9.]+M)/);
        if (totalMatch && totalMatch[1]) mem.swapTotal = totalMatch[1];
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
        if (fs.existsSync(root) && fs.statfsSync) {
          const stats = fs.statfsSync(root);
          if (stats && stats.blocks && stats.bsize) {
            const total = stats.bsize * stats.blocks;
            const free = stats.bsize * stats.bfree;
            const used = Math.max(0, total - free);
            if (total > 0) {
              drives.push({
                mount: root,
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
        // Drive not mounted, optical disk, or inaccessible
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

            if (fsName.startsWith('/dev/') || mount === '/' || mount.startsWith('/System/Volumes/Data') || mount.startsWith('/home') || mount.startsWith('/mnt')) {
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
      // Fallback
    }

    if (drives.length === 0 && fs.statfsSync) {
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
    // Graceful fallback
  }

  return result;
}

/**
 * Master System Information Gatherer
 */
function getSystemInfo() {
  const platform = process.platform;
  const cpu = getCpuInfo();
  const memory = getMemoryInfo();
  const storage = getDiskInfo();
  const network = getNetworkInfo();

  let platformDetails = null;
  let graphics = [];
  let battery = null;
  let osName = (os.type && os.type()) || 'Unknown OS';
  let systemManufacturer = 'Unknown';
  let systemModel = 'Unknown';
  let biosVersion = 'Unknown';

  try {
    if (platform === 'win32') {
      platformDetails = getWindowsPlatform();
      graphics = getWindowsGraphics();
      battery = getWindowsBattery();
      osName = `${platformDetails.osName} ${platformDetails.osVersion || ''} (Build ${platformDetails.osBuild || (os.release && os.release()) || ''})`.trim();
      systemManufacturer = platformDetails.systemManufacturer;
      systemModel = platformDetails.systemModel;
      biosVersion = `${platformDetails.biosVersion} (${platformDetails.biosDate || 'N/A'})`.trim();
    } else if (platform === 'darwin') {
      platformDetails = getDarwinPlatform();
      graphics = getDarwinGraphics();
      battery = getDarwinBattery();
      osName = `macOS ${platformDetails.osVersion || (os.release && os.release()) || ''} (Build ${platformDetails.osBuild || 'N/A'})`;
      systemManufacturer = 'Apple Inc.';
      systemModel = platformDetails.modelIdentifier || 'Mac';
      biosVersion = 'Apple EFI Firmware';
    } else if (platform === 'linux') {
      platformDetails = getLinuxPlatform();
      graphics = getLinuxGraphics();
      battery = getLinuxBattery();
      osName = platformDetails.prettyName || `${platformDetails.distro} ${platformDetails.distroVersion || ''} (Kernel ${(os.release && os.release()) || ''})`.trim();
      systemManufacturer = platformDetails.systemManufacturer || 'Generic Linux PC';
      systemModel = platformDetails.systemModel || 'Generic System';
      biosVersion = platformDetails.biosVersion ? `${platformDetails.biosVersion} (${platformDetails.biosDate || 'N/A'})` : 'N/A';
    }
  } catch {
    // Fail-safe protection
  }

  let loadAvg = ['0.00', '0.00', '0.00'];
  try {
    if (os.loadavg) {
      loadAvg = os.loadavg().map(v => (typeof v === 'number' && !isNaN(v)) ? v.toFixed(2) : '0.00');
    }
  } catch {
    // Ignored
  }

  let currentUser = 'Unknown';
  try {
    currentUser = (os.userInfo && os.userInfo().username) || process.env.USERNAME || process.env.USER || 'Unknown';
  } catch {
    currentUser = process.env.USERNAME || process.env.USER || 'Unknown';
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

  const memUsage = process.memoryUsage ? process.memoryUsage() : { heapUsed: 0, heapTotal: 0, external: 0 };

  return {
    system: {
      hostName: (os.hostname && os.hostname()) || 'localhost',
      osName,
      osType: (os.type && os.type()) || 'Unknown',
      osPlatform: (os.platform && os.platform()) || process.platform,
      osRelease: (os.release && os.release()) || '',
      osArchitecture: (os.arch && os.arch()) || '',
      systemManufacturer,
      systemModel,
      biosVersion,
      systemLocale,
      timeZone,
      uptime: formatUptime(uptimeSec),
      uptimeSeconds: uptimeSec,
      loadAverage: `${loadAvg[0]}, ${loadAvg[1]}, ${loadAvg[2]} (1m, 5m, 15m)`,
      currentUser
    },
    hardware: {
      processor: cpu,
      memory,
      graphics,
      battery
    },
    storage,
    network,
    platformSpecific: platformDetails,
    runtime: {
      nodeVersion: process.version || '',
      v8Version: (process.versions && process.versions.v8) || '',
      pid: process.pid || 0,
      execPath: process.execPath || '',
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
