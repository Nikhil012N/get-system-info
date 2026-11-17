'use strict';

const os = require('os');
const fs = require('fs');
const { execSafe, readFileSafe } = require('./utils');

/**
 * Windows Hardware & Platform Gatherer
 */
function getWindowsPlatform() {
  const details = {
    systemManufacturer: 'Unknown',
    systemModel: 'Unknown',
    baseBoardManufacturer: 'Unknown',
    baseBoardProduct: 'Unknown',
    baseBoardVersion: '',
    biosVendor: '',
    biosVersion: 'Unknown',
    biosDate: 'Unknown',
    osName: 'Microsoft Windows',
    osVersion: '',
    osBuild: '',
    osEdition: '',
    registeredOwner: '',
    timeZone: '',
    domain: process.env.USERDOMAIN || 'WORKGROUP',
    windowsDirectory: process.env.SystemRoot || 'C:\\Windows',
    systemDirectory: (process.env.SystemRoot ? `${process.env.SystemRoot}\\System32` : 'C:\\Windows\\System32'),
    bootDevice: '\\Device\\HarddiskVolume1'
  };

  try {
    const biosReg = execSafe('reg query "HKLM\\HARDWARE\\DESCRIPTION\\System\\BIOS"');
    if (biosReg) {
      const getVal = (name) => {
        try {
          const m = biosReg.match(new RegExp(`${name}\\s+REG_SZ\\s+(.+)`, 'i'));
          return m ? m[1].trim() : '';
        } catch {
          return '';
        }
      };
      details.systemManufacturer = getVal('SystemManufacturer') || details.systemManufacturer;
      details.systemModel = getVal('SystemProductName') || details.systemModel;
      details.baseBoardManufacturer = getVal('BaseBoardManufacturer') || details.baseBoardManufacturer;
      details.baseBoardProduct = getVal('BaseBoardProduct') || details.baseBoardProduct;
      details.baseBoardVersion = getVal('BaseBoardVersion') || details.baseBoardVersion;
      details.biosVendor = getVal('BIOSVendor') || details.biosVendor;
      details.biosVersion = getVal('BIOSVersion') || details.biosVersion;
      details.biosDate = getVal('BIOSReleaseDate') || details.biosDate;
    }
  } catch {
    // BIOS query failed
  }

  try {
    const cvReg = execSafe('reg query "HKLM\\SOFTWARE\\Microsoft\\Windows NT\\CurrentVersion"');
    if (cvReg) {
      const getVal = (name) => {
        try {
          const m = cvReg.match(new RegExp(`${name}\\s+REG_SZ\\s+(.+)`, 'i'));
          return m ? m[1].trim() : '';
        } catch {
          return '';
        }
      };
      const pName = getVal('ProductName');
      const dVer = getVal('DisplayVersion');
      const cBuild = getVal('CurrentBuild') || getVal('CurrentBuildNumber');
      const edition = getVal('EditionID');
      const rOwner = getVal('RegisteredOwner');
      if (pName) details.osName = pName;
      if (dVer) details.osVersion = dVer;
      if (cBuild) details.osBuild = cBuild;
      if (edition) details.osEdition = edition;
      if (rOwner) details.registeredOwner = rOwner;
    }
  } catch {
    // OS CurrentVersion query failed
  }

  try {
    const tzReg = execSafe('reg query "HKLM\\SYSTEM\\CurrentControlSet\\Control\\TimeZoneInformation" /v TimeZoneKeyName');
    const tzMatch = tzReg.match(/TimeZoneKeyName\s+REG_SZ\s+(.+)/i);
    if (tzMatch) {
      details.timeZone = tzMatch[1].trim();
    } else {
      details.timeZone = (Intl && Intl.DateTimeFormat) ? Intl.DateTimeFormat().resolvedOptions().timeZone || '' : '';
    }
  } catch {
    details.timeZone = '';
  }

  return details;
}

/**
 * Windows GPU Graphics Controller Detection
 */
function getWindowsGraphics() {
  const gpus = [];
  try {
    const regOut = execSafe('reg query "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e968-e325-11ce-bfc1-08002be10318}" /s /v DriverDesc');
    if (regOut) {
      const matches = regOut.matchAll(/DriverDesc\s+REG_SZ\s+(.+)/gi);
      for (const m of matches) {
        if (m && m[1]) {
          const name = m[1].trim();
          if (name && !gpus.some(g => g.model === name)) {
            gpus.push({ model: name, vendor: getVendorFromName(name) });
          }
        }
      }
    }
  } catch {
    // Graceful fallback
  }
  return gpus;
}

/**
 * Windows Battery Detection via .NET SystemInformation
 */
function getWindowsBattery() {
  try {
    const percentStr = execSafe('powershell -NoProfile -Command "[System.Windows.Forms.SystemInformation]::PowerStatus.BatteryLifePercent"');
    const statusStr = execSafe('powershell -NoProfile -Command "[System.Windows.Forms.SystemInformation]::PowerStatus.PowerLineStatus.ToString()"');
    const chargeStr = execSafe('powershell -NoProfile -Command "[System.Windows.Forms.SystemInformation]::PowerStatus.BatteryChargeStatus.ToString()"');

    if (percentStr && !isNaN(parseFloat(percentStr))) {
      const parsed = parseFloat(percentStr);
      const percent = Math.round(parsed * 100);
      if (percent >= 0 && percent <= 100) {
        return {
          hasBattery: true,
          percent: `${percent}%`,
          powerLineStatus: statusStr || 'Unknown',
          chargingStatus: chargeStr || 'Unknown',
          isCharging: (statusStr || '').toLowerCase() === 'online'
        };
      }
    }
  } catch {
    // Graceful fallback
  }
  return null;
}

/**
 * macOS Deep Telemetry (system_profiler & sysctl)
 */
function getDarwinPlatform() {
  const details = {
    modelName: 'Apple Mac',
    modelIdentifier: '',
    osVersion: '',
    osBuild: '',
    kernelVersion: (os.release && os.release()) || '',
    chipArchitecture: (os.arch && os.arch()) || '',
    serialNumber: '',
    hardwareUUID: '',
    sipEnabled: ''
  };

  try {
    details.modelIdentifier = execSafe('sysctl -n hw.model') || '';
    details.osVersion = execSafe('sw_vers -productVersion') || '';
    details.osBuild = execSafe('sw_vers -buildVersion') || '';

    const sip = execSafe('csrutil status');
    if (sip) {
      details.sipEnabled = sip.includes('enabled') ? 'Enabled' : 'Disabled';
    }

    const ioreg = execSafe('ioreg -l -d 2 -c IOPlatformExpertDevice');
    if (ioreg) {
      const serialMatch = ioreg.match(/"IOPlatformSerialNumber"\s*=\s*"([^"]+)"/);
      if (serialMatch) details.serialNumber = serialMatch[1];
      const uuidMatch = ioreg.match(/"IOPlatformUUID"\s*=\s*"([^"]+)"/);
      if (uuidMatch) details.hardwareUUID = uuidMatch[1];
    }
  } catch {
    // Graceful fallback
  }

  return details;
}

/**
 * macOS GPU Detection
 */
function getDarwinGraphics() {
  const gpus = [];
  try {
    const profiler = execSafe('system_profiler SPDisplaysDataType');
    if (profiler) {
      const lines = profiler.split('\n');
      let currentChipset = '';
      let currentVram = '';
      for (const line of lines) {
        const trimmed = (line || '').trim();
        if (trimmed.startsWith('Chipset Model:')) {
          currentChipset = trimmed.replace('Chipset Model:', '').trim();
        } else if (trimmed.startsWith('VRAM (Total):') || trimmed.startsWith('VRAM (Dynamic, Max):')) {
          const parts = trimmed.split(':');
          if (parts[1]) currentVram = parts[1].trim();
        }

        if (currentChipset && (trimmed.startsWith('Vendor:') || trimmed === '')) {
          if (!gpus.some(g => g.model === currentChipset)) {
            gpus.push({
              model: currentChipset,
              vram: currentVram || 'Shared',
              vendor: getVendorFromName(currentChipset)
            });
          }
          currentChipset = '';
          currentVram = '';
        }
      }
    }
  } catch {
    // Graceful fallback
  }
  return gpus;
}

/**
 * macOS Battery Detection via pmset
 */
function getDarwinBattery() {
  try {
    const pmset = execSafe('pmset -g batt');
    if (pmset && pmset.includes('InternalBattery')) {
      const percentMatch = pmset.match(/(\d+)%/);
      const stateMatch = pmset.match(/;\s*([^;]+);\s*(.*)/);
      return {
        hasBattery: true,
        percent: percentMatch ? `${percentMatch[1]}%` : 'Unknown',
        chargingStatus: stateMatch ? stateMatch[1].trim() : 'Unknown',
        isCharging: pmset.includes('charging') || pmset.includes('AC Power')
      };
    }
  } catch {
    // Graceful fallback
  }
  return null;
}

/**
 * Linux Deep Telemetry (/etc/os-release, /sys/class/dmi/id, /proc)
 */
function getLinuxPlatform() {
  const details = {
    distro: 'Linux',
    distroVersion: '',
    prettyName: '',
    codename: '',
    kernelVersion: (os.release && os.release()) || '',
    architecture: (os.arch && os.arch()) || '',
    systemManufacturer: '',
    systemModel: '',
    biosVendor: '',
    biosVersion: '',
    biosDate: '',
    boardVendor: '',
    boardName: '',
    chassisType: ''
  };

  try {
    const osRelease = readFileSafe('/etc/os-release') || readFileSafe('/usr/lib/os-release');
    if (osRelease) {
      const lines = osRelease.split('\n');
      for (const line of lines) {
        const clean = (val) => val.replace(/^["']|["']$/g, '').trim();
        if (line.startsWith('PRETTY_NAME=')) details.prettyName = clean(line.slice(12));
        else if (line.startsWith('NAME=')) details.distro = clean(line.slice(5));
        else if (line.startsWith('VERSION_ID=')) details.distroVersion = clean(line.slice(11));
        else if (line.startsWith('VERSION_CODENAME=')) details.codename = clean(line.slice(17));
      }
    }

    details.systemManufacturer = readFileSafe('/sys/class/dmi/id/sys_vendor') || 'Generic Linux PC';
    details.systemModel = readFileSafe('/sys/class/dmi/id/product_name') || readFileSafe('/sys/class/dmi/id/board_name') || 'Generic Model';
    details.biosVendor = readFileSafe('/sys/class/dmi/id/bios_vendor');
    details.biosVersion = readFileSafe('/sys/class/dmi/id/bios_version');
    details.biosDate = readFileSafe('/sys/class/dmi/id/bios_date');
    details.boardVendor = readFileSafe('/sys/class/dmi/id/board_vendor');
    details.boardName = readFileSafe('/sys/class/dmi/id/board_name');
    details.chassisType = readFileSafe('/sys/class/dmi/id/chassis_type');
  } catch {
    // Graceful fallback
  }

  return details;
}

/**
 * Linux GPU Detection via lspci
 */
function getLinuxGraphics() {
  const gpus = [];
  try {
    const lspci = execSafe('lspci');
    if (lspci) {
      const lines = lspci.split('\n');
      for (const line of lines) {
        if (/VGA compatible controller|3D controller|Display controller/i.test(line)) {
          const parts = line.split(': ');
          const model = parts.length > 1 ? parts[1].trim() : line.trim();
          if (model && !gpus.some(g => g.model === model)) {
            gpus.push({ model, vendor: getVendorFromName(model) });
          }
        }
      }
    }
  } catch {
    // Graceful fallback
  }
  return gpus;
}

/**
 * Linux Battery Detection via /sys/class/power_supply
 */
function getLinuxBattery() {
  try {
    const powerDir = '/sys/class/power_supply';
    if (fs.existsSync(powerDir)) {
      const devices = fs.readdirSync(powerDir);
      for (const dev of devices) {
        if (dev.startsWith('BAT')) {
          const capacity = readFileSafe(`${powerDir}/${dev}/capacity`);
          const status = readFileSafe(`${powerDir}/${dev}/status`);
          if (capacity) {
            return {
              hasBattery: true,
              percent: `${capacity}%`,
              chargingStatus: status || 'Unknown',
              isCharging: (status || '').toLowerCase() === 'charging'
            };
          }
        }
      }
    }
  } catch {
    // Graceful fallback
  }
  return null;
}

/**
 * Helper: detect GPU vendor
 */
function getVendorFromName(name) {
  if (!name || typeof name !== 'string') return 'Unknown';
  const lower = name.toLowerCase();
  if (lower.includes('nvidia') || lower.includes('geforce') || lower.includes('quadro') || lower.includes('rtx') || lower.includes('gtx')) return 'NVIDIA';
  if (lower.includes('intel') || lower.includes('uhd') || lower.includes('iris') || lower.includes('arc')) return 'Intel';
  if (lower.includes('amd') || lower.includes('radeon') || lower.includes('ati')) return 'AMD';
  if (lower.includes('apple') || lower.includes('m1') || lower.includes('m2') || lower.includes('m3') || lower.includes('m4')) return 'Apple';
  return 'Unknown';
}

module.exports = {
  getWindowsPlatform,
  getWindowsGraphics,
  getWindowsBattery,
  getDarwinPlatform,
  getDarwinGraphics,
  getDarwinBattery,
  getLinuxPlatform,
  getLinuxGraphics,
  getLinuxBattery
};
