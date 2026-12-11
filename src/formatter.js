'use strict';

const hasColor = !process.env.NO_COLOR && (process.stdout.isTTY || process.env.FORCE_COLOR);

const colors = {
  reset: hasColor ? '\x1b[0m' : '',
  bold: hasColor ? '\x1b[1m' : '',
  dim: hasColor ? '\x1b[2m' : '',
  cyan: hasColor ? '\x1b[36m' : '',
  green: hasColor ? '\x1b[32m' : '',
  yellow: hasColor ? '\x1b[33m' : '',
  blue: hasColor ? '\x1b[34m' : '',
  magenta: hasColor ? '\x1b[35m' : '',
  gray: hasColor ? '\x1b[90m' : '',
  red: hasColor ? '\x1b[31m' : ''
};

function toSafeString(value) {
  try {
    if (value === null || value === undefined) return '';
    return String(value);
  } catch {
    return '';
  }
}

function formatKeyVal(key, val, pad = 28) {
  const safeKey = toSafeString(key || 'Item') + ':';
  const paddedKey = safeKey.padEnd(pad, ' ');
  const rawVal = (val !== undefined && val !== null && val !== '') ? toSafeString(val) : 'N/A';
  const safeVal = rawVal !== '' ? rawVal : 'N/A';
  return `  ${colors.dim}${paddedKey}${colors.reset} ${colors.bold}${safeVal}${colors.reset}`;
}

function formatSectionHeader(title) {
  return `\n${colors.cyan}${colors.bold}┌── [ ${(title || 'Section').toUpperCase()} ]${colors.reset}\n${colors.cyan}│${colors.reset}`;
}

function formatTableInner(info, options) {
  const isMsinfo = options === true || (options && typeof options === 'object' && options.msinfo === true);
  const lines = [];

  if (!info || typeof info !== 'object') {
    return `${colors.red}Error: No system information available.${colors.reset}`;
  }

  const system = info.system || {};
  const hardware = info.hardware || {};
  const processor = hardware.processor || {};
  const memory = hardware.memory || {};
  const graphics = hardware.graphics || [];
  const displays = hardware.displays || [];
  const audio = hardware.audio || [];
  const physicalDisks = hardware.physicalDisks || [];
  const battery = hardware.battery || null;
  const storage = info.storage || [];
  const network = info.network || [];
  const runtime = info.runtime || {};

  // Header Banner
  lines.push(`${colors.blue}${colors.bold}======================================================================${colors.reset}`);
  lines.push(`${colors.green}${colors.bold}            GET-SYSTEM-INFO (Full Enterprise System Report)          ${colors.reset}`);
  lines.push(`${colors.dim}                 Timestamp: ${info.timestamp || new Date().toISOString()}                  ${colors.reset}`);
  lines.push(`${colors.blue}${colors.bold}======================================================================${colors.reset}`);

  // SYSTEM OVERVIEW
  lines.push(formatSectionHeader('System Overview'));
  lines.push(formatKeyVal('OS Name', system.osName));
  lines.push(formatKeyVal('Platform / Kernel', `${system.osPlatform || 'Unknown'} (${system.osType || ''} ${system.osRelease || ''})`));
  lines.push(formatKeyVal('OS Architecture', `${system.osArchitecture || ''} (${system.osMachine || 'x86_64'})`));
  lines.push(formatKeyVal('Host Name', system.hostName));
  lines.push(formatKeyVal('System Manufacturer', system.systemManufacturer));
  lines.push(formatKeyVal('System Model', system.systemModel));
  lines.push(formatKeyVal('Firmware / BIOS', system.biosVersion));
  lines.push(formatKeyVal('System Locale', system.systemLocale));
  lines.push(formatKeyVal('Time Zone', system.timeZone));
  lines.push(formatKeyVal('Current User', `${system.currentUser} (${system.userHome || ''})`));
  lines.push(formatKeyVal('System Uptime', system.uptime));
  lines.push(formatKeyVal('Load Average', system.loadAverage));

  // PROCESSOR
  lines.push(formatSectionHeader('Processor (CPU)'));
  lines.push(formatKeyVal('CPU Model', processor.model));
  lines.push(formatKeyVal('Vendor / Arch', `${processor.vendor || 'Unknown'} (${processor.architecture || 'Unknown'})`));
  if (processor.identifier && processor.identifier !== 'N/A') lines.push(formatKeyVal('Microarchitecture ID', processor.identifier));
  lines.push(formatKeyVal('Cores (Logical / Phys)', `${processor.logicalCores || 1} Logical / ${processor.physicalCores || 1} Physical`));
  lines.push(formatKeyVal('Clock Speed', processor.speed));
  if (processor.cacheL1 && processor.cacheL1 !== 'N/A') lines.push(formatKeyVal('L1 Cache', processor.cacheL1));
  if (processor.cacheL2 && processor.cacheL2 !== 'N/A') lines.push(formatKeyVal('L2 Cache', processor.cacheL2));
  if (processor.cacheL3 && processor.cacheL3 !== 'N/A') lines.push(formatKeyVal('L3 Cache', processor.cacheL3));

  // MEMORY
  lines.push(formatSectionHeader('Physical & Virtual Memory'));
  lines.push(formatKeyVal('Total Physical RAM', memory.totalFormatted));
  lines.push(formatKeyVal('Available / Free RAM', `${memory.freeFormatted || 'N/A'} (Free)`));
  lines.push(formatKeyVal('Used Physical RAM', `${memory.usedFormatted || 'N/A'} (${memory.usePercent || '0%'})`));
  if (memory.swapTotal && memory.swapTotal !== 'N/A') {
    lines.push(formatKeyVal('Swap Total', memory.swapTotal));
    lines.push(formatKeyVal('Swap Free', memory.swapFree));
    if (memory.swapUsed && memory.swapUsed !== 'N/A') lines.push(formatKeyVal('Swap Used', memory.swapUsed));
  }

  // GRAPHICS / DISPLAY ADAPTERS
  if (Array.isArray(graphics) && graphics.length > 0) {
    lines.push(formatSectionHeader('Graphics (GPU) Adapters'));
    graphics.forEach((gpu, i) => {
      const g = (gpu && typeof gpu === 'object') ? gpu : {};
      const extra = [];
      if (g.vram) extra.push(`${toSafeString(g.vram)} VRAM`);
      if (g.driverVersion && g.driverVersion !== 'N/A') extra.push(`Driver: ${toSafeString(g.driverVersion)}`);
      if (g.driverDate && g.driverDate !== 'N/A') extra.push(`Date: ${toSafeString(g.driverDate)}`);
      const extraStr = extra.length > 0 ? ` [${extra.join(' | ')}]` : '';
      lines.push(formatKeyVal(`GPU #${i + 1} (${toSafeString(g.vendor || 'Unknown')})`, (toSafeString(g.model) || 'Unknown GPU') + extraStr));
    });
  }

  // DISPLAYS / MONITORS
  if (Array.isArray(displays) && displays.length > 0) {
    lines.push(formatSectionHeader('Connected Displays & Monitors'));
    displays.forEach((disp, i) => {
      const d = (disp && typeof disp === 'object') ? disp : {};
      const details = `${toSafeString(d.resolution) || 'Unknown'} (${toSafeString(d.colorDepth) || '24-bit'}) ${d.isPrimary ? '[Primary]' : ''}`;
      lines.push(formatKeyVal(`Display #${i + 1}`, `${toSafeString(d.deviceName) || 'Display'} - ${details}`));
    });
  }

  // PHYSICAL DISK HARDWARE
  if (Array.isArray(physicalDisks) && physicalDisks.length > 0) {
    lines.push(formatSectionHeader('Physical Storage Hardware'));
    physicalDisks.forEach((disk, i) => {
      const d = (disk && typeof disk === 'object') ? disk : {};
      lines.push(formatKeyVal(`Disk #${i + 1}`, `${toSafeString(d.model) || 'Unknown Disk'} (S/N: ${toSafeString(d.serial) || 'N/A'}${d.size ? ' | ' + toSafeString(d.size) : ''})`));
    });
  }

  // MOUNTED STORAGE DRIVES
  lines.push(formatSectionHeader('Mounted Filesystems & Drives'));
  if (Array.isArray(storage) && storage.length > 0) {
    storage.forEach((drive) => {
      const d = (drive && typeof drive === 'object') ? drive : {};
      lines.push(formatKeyVal(`Drive [${toSafeString(d.mount) || 'Disk'}]`, `${toSafeString(d.totalFormatted) || 'N/A'} total | ${toSafeString(d.freeFormatted) || 'N/A'} free (${toSafeString(d.usePercent) || '0%'} used)`));
    });
  } else {
    lines.push(`  ${colors.dim}No storage drive information accessible.${colors.reset}`);
  }

  // AUDIO DEVICES
  if (Array.isArray(audio) && audio.length > 0) {
    lines.push(formatSectionHeader('Audio & Sound Devices'));
    audio.forEach((snd, i) => {
      lines.push(formatKeyVal(`Audio Device #${i + 1}`, toSafeString(snd) || 'Unknown Device'));
    });
  }

  // BATTERY & POWER
  if (battery && battery.hasBattery) {
    lines.push(formatSectionHeader('Power & Battery'));
    lines.push(formatKeyVal('Battery Level', battery.percent));
    lines.push(formatKeyVal('Charging Status', battery.chargingStatus));
    lines.push(formatKeyVal('AC Power Connected', battery.isCharging ? 'Yes' : 'No'));
  }

  // NETWORK
  lines.push(formatSectionHeader('Network Interfaces'));
  if (Array.isArray(network) && network.length > 0) {
    network.forEach((net) => {
      const n = (net && typeof net === 'object') ? net : {};
      lines.push(formatKeyVal(`${toSafeString(n.name) || 'eth0'} (${toSafeString(n.family) || 'IPv4'})`, `${toSafeString(n.address) || '0.0.0.0'} [MAC: ${toSafeString(n.mac) || 'N/A'}]`));
    });
  } else {
    lines.push(`  ${colors.dim}No active network interfaces detected.${colors.reset}`);
  }

  // PLATFORM SPECIFIC DEEP TELEMETRY
  if (info.platformSpecific && typeof info.platformSpecific === 'object') {
    const platformTitle = system.osPlatform === 'win32'
      ? 'Windows Enterprise Telemetry (msinfo32)'
      : system.osPlatform === 'darwin'
      ? 'macOS Hardware & Security (system_profiler)'
      : 'Linux DMI & Hardware Specifications';

    lines.push(formatSectionHeader(platformTitle));
    Object.entries(info.platformSpecific).forEach(([k, v]) => {
      if (v !== undefined && v !== null && v !== '') {
        const readableKey = toSafeString(k).replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
        lines.push(formatKeyVal(readableKey, toSafeString(v) || 'N/A'));
      }
    });
  } else if (isMsinfo) {
    lines.push(formatSectionHeader('Platform Details (msinfo)'));
    lines.push(`  ${colors.dim}No platform-specific details available on this system.${colors.reset}`);
  }

  // RUNTIME
  lines.push(formatSectionHeader('Runtime & Process'));
  const engineVersionStr = toSafeString(runtime.engineVersion || runtime.nodeVersion || '');
  const enginePrefix = engineVersionStr && !engineVersionStr.startsWith('v') ? 'v' : '';
  lines.push(formatKeyVal('Engine / Runtime', `${toSafeString(runtime.engine) || 'Node.js'} ${enginePrefix}${engineVersionStr}`));
  if (runtime.engine !== 'Node.js' && runtime.nodeVersion) {
    lines.push(formatKeyVal('Node Compatibility', runtime.nodeVersion));
  }
  lines.push(formatKeyVal('V8 Engine', runtime.v8Version || 'N/A'));
  lines.push(formatKeyVal('Process ID (PID)', toSafeString(runtime.pid || 0) || '0'));
  lines.push(formatKeyVal('Executable', runtime.execPath));
  lines.push(formatKeyVal('RSS Memory', runtime.rssMemory || 'N/A'));
  lines.push(formatKeyVal('Heap Memory', `${runtime.heapUsed || 'N/A'} (Used) / ${runtime.heapTotal || 'N/A'} (Total)`));

  lines.push(`\n${colors.blue}${colors.bold}----------------------------------------------------------------------${colors.reset}\n`);

  return lines.join('\n');
}

// Public entry point: formatting must never throw, regardless of input shape.
function formatTable(info, options) {
  try {
    return formatTableInner(info, options);
  } catch {
    try {
      const host = (info && info.system && info.system.hostName) ? toSafeString(info.system.hostName) : 'Unknown';
      return `${colors.red}Error: Unable to render full system report.${colors.reset}\nHost: ${host}`;
    } catch {
      return 'Error: Unable to render system report.';
    }
  }
}

module.exports = {
  colors,
  formatTable
};
