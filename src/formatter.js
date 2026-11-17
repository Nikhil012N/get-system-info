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

function formatKeyVal(key, val, pad = 28) {
  const safeKey = (key || 'Item') + ':';
  const paddedKey = safeKey.padEnd(pad, ' ');
  const safeVal = (val !== undefined && val !== null && val !== '') ? val : 'N/A';
  return `  ${colors.dim}${paddedKey}${colors.reset} ${colors.bold}${safeVal}${colors.reset}`;
}

function formatSectionHeader(title) {
  return `\n${colors.cyan}${colors.bold}┌── [ ${(title || 'Section').toUpperCase()} ]${colors.reset}\n${colors.cyan}│${colors.reset}`;
}

function formatTable(info) {
  const lines = [];

  // Protect against null/undefined info object
  if (!info || typeof info !== 'object') {
    return `${colors.red}Error: No system information available.${colors.reset}`;
  }

  const system = info.system || {};
  const hardware = info.hardware || {};
  const processor = hardware.processor || {};
  const memory = hardware.memory || {};
  const graphics = hardware.graphics || [];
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
  lines.push(formatKeyVal('OS Architecture', system.osArchitecture));
  lines.push(formatKeyVal('Host Name', system.hostName));
  lines.push(formatKeyVal('System Manufacturer', system.systemManufacturer));
  lines.push(formatKeyVal('System Model', system.systemModel));
  lines.push(formatKeyVal('Firmware / BIOS', system.biosVersion));
  lines.push(formatKeyVal('System Locale', system.systemLocale));
  lines.push(formatKeyVal('Time Zone', system.timeZone));
  lines.push(formatKeyVal('Current User', system.currentUser));
  lines.push(formatKeyVal('System Uptime', system.uptime));
  lines.push(formatKeyVal('Load Average', system.loadAverage));

  // PROCESSOR
  lines.push(formatSectionHeader('Processor (CPU)'));
  lines.push(formatKeyVal('CPU Model', processor.model));
  lines.push(formatKeyVal('Vendor / Arch', `${processor.vendor || 'Unknown'} (${processor.architecture || 'Unknown'})`));
  lines.push(formatKeyVal('Cores (Logical / Phys)', `${processor.logicalCores || 1} Logical / ${processor.physicalCores || 1} Physical`));
  lines.push(formatKeyVal('Clock Speed', processor.speed));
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
  }

  // GRAPHICS / DISPLAY ADAPTERS
  if (Array.isArray(graphics) && graphics.length > 0) {
    lines.push(formatSectionHeader('Graphics (GPU) Adapters'));
    graphics.forEach((gpu, i) => {
      lines.push(formatKeyVal(`GPU #${i + 1} (${gpu.vendor || 'Unknown'})`, (gpu.model || 'Unknown GPU') + (gpu.vram ? ` [${gpu.vram} VRAM]` : '')));
    });
  }

  // BATTERY & POWER
  if (battery && battery.hasBattery) {
    lines.push(formatSectionHeader('Power & Battery'));
    lines.push(formatKeyVal('Battery Level', battery.percent));
    lines.push(formatKeyVal('Charging Status', battery.chargingStatus));
    lines.push(formatKeyVal('AC Power Connected', battery.isCharging ? 'Yes' : 'No'));
  }

  // STORAGE
  lines.push(formatSectionHeader('Storage Drives & Filesystems'));
  if (Array.isArray(storage) && storage.length > 0) {
    storage.forEach((drive) => {
      lines.push(formatKeyVal(`Drive [${drive.mount || 'Disk'}]`, `${drive.totalFormatted || 'N/A'} total | ${drive.freeFormatted || 'N/A'} free (${drive.usePercent || '0%'} used)`));
    });
  } else {
    lines.push(`  ${colors.dim}No storage drive information accessible.${colors.reset}`);
  }

  // NETWORK
  lines.push(formatSectionHeader('Network Interfaces'));
  if (Array.isArray(network) && network.length > 0) {
    network.forEach((net) => {
      lines.push(formatKeyVal(`${net.name || 'eth0'} (${net.family || 'IPv4'})`, `${net.address || '0.0.0.0'} [MAC: ${net.mac || 'N/A'}]`));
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
        const readableKey = k.replace(/([A-Z])/g, ' $1').replace(/^./, str => str.toUpperCase());
        lines.push(formatKeyVal(readableKey, v.toString()));
      }
    });
  }

  // RUNTIME
  lines.push(formatSectionHeader('Runtime & Process'));
  lines.push(formatKeyVal('Node.js Version', runtime.nodeVersion));
  lines.push(formatKeyVal('V8 Engine', runtime.v8Version));
  lines.push(formatKeyVal('Process ID (PID)', (runtime.pid || 0).toString()));
  lines.push(formatKeyVal('Node Executable', runtime.execPath));
  lines.push(formatKeyVal('Process Memory', `${runtime.heapUsed || 'N/A'} (Heap Used) / ${runtime.heapTotal || 'N/A'} (Heap Total)`));

  lines.push(`\n${colors.blue}${colors.bold}----------------------------------------------------------------------${colors.reset}\n`);

  return lines.join('\n');
}

module.exports = {
  colors,
  formatTable
};
