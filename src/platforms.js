'use strict';

let os = {};
let fs = {};
try { os = require('os'); } catch { os = {}; }
try { fs = require('fs'); } catch { fs = {}; }
const { execSafe, readFileSafe, formatBytes } = require('./utils');

/**
 * Windows Hardware & Platform Deep Gatherer
 */
function getWindowsPlatform() {
  const details = {
    systemManufacturer: 'Unknown',
    systemModel: 'Unknown',
    systemSku: '',
    systemFamily: '',
    baseBoardManufacturer: 'Unknown',
    baseBoardProduct: 'Unknown',
    baseBoardVersion: '',
    baseBoardSerial: '',
    biosVendor: 'Unknown',
    biosVersion: 'Unknown',
    biosDate: 'Unknown',
    biosRelease: '',
    osName: 'Microsoft Windows',
    osVersion: '',
    osBuild: '',
    osBuildLab: '',
    osRevision: '',
    osEdition: '',
    compositionEdition: '',
    registeredOwner: '',
    registeredOrg: '',
    installDate: '',
    machineGuid: '',
    secureBoot: 'Disabled',
    virtualizationBasedSecurity: 'Disabled',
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
      details.systemSku = getVal('SystemSKU') || details.systemSku;
      details.systemFamily = getVal('SystemFamily') || details.systemFamily;
      details.baseBoardManufacturer = getVal('BaseBoardManufacturer') || details.baseBoardManufacturer;
      details.baseBoardProduct = getVal('BaseBoardProduct') || details.baseBoardProduct;
      details.baseBoardVersion = getVal('BaseBoardVersion') || details.baseBoardVersion;
      details.biosVendor = getVal('BIOSVendor') || details.biosVendor;
      details.biosVersion = getVal('BIOSVersion') || details.biosVersion;
      details.biosDate = getVal('BIOSReleaseDate') || details.biosDate;
      const bMaj = getVal('BiosMajorRelease');
      const bMin = getVal('BiosMinorRelease');
      if (bMaj) details.biosRelease = `${bMaj}.${bMin || '0'}`;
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
      const getDword = (name) => {
        try {
          const m = cvReg.match(new RegExp(`${name}\\s+REG_DWORD\\s+0x([0-9a-fA-F]+)`, 'i'));
          return m ? parseInt(m[1], 16) : null;
        } catch {
          return null;
        }
      };

      const pName = getVal('ProductName');
      const dVer = getVal('DisplayVersion');
      const cBuild = getVal('CurrentBuild') || getVal('CurrentBuildNumber');
      const edition = getVal('EditionID');
      const compEdition = getVal('CompositionEditionID');
      const rOwner = getVal('RegisteredOwner');
      const rOrg = getVal('RegisteredOrganization');
      const bLab = getVal('BuildLabEx') || getVal('BuildLab');
      const ubr = getDword('UBR');
      const instDword = getDword('InstallDate');

      if (pName) details.osName = pName;
      if (dVer) details.osVersion = dVer;
      if (cBuild) details.osBuild = cBuild;
      if (ubr !== null) details.osRevision = ubr.toString();
      if (bLab) details.osBuildLab = bLab;
      if (edition) details.osEdition = edition;
      if (compEdition) details.compositionEdition = compEdition;
      if (rOwner && !rOwner.includes('REG_SZ')) details.registeredOwner = rOwner;
      if (rOrg && !rOrg.includes('REG_SZ')) details.registeredOrg = rOrg;
      if (instDword) details.installDate = new Date(instDword * 1000).toISOString().split('T')[0];
    }
  } catch {
    // CurrentVersion query failed
  }

  // Machine GUID
  try {
    const guidReg = execSafe('reg query "HKLM\\SOFTWARE\\Microsoft\\Cryptography" /v MachineGuid');
    const m = guidReg ? guidReg.match(/MachineGuid\s+REG_SZ\s+(.+)/i) : null;
    if (m) details.machineGuid = m[1].trim();
  } catch {
    // Ignored
  }

  // UEFI Secure Boot State
  try {
    const sbReg = execSafe('reg query "HKLM\\SYSTEM\\CurrentControlSet\\Control\\SecureBoot\\State" /v UEFISecureBootEnabled');
    if (sbReg && sbReg.includes('0x1')) details.secureBoot = 'Enabled (UEFI)';
    else if (sbReg && sbReg.includes('0x0')) details.secureBoot = 'Disabled';
  } catch {
    // Ignored
  }

  // Virtualization-Based Security (VBS)
  try {
    const vbsReg = execSafe('reg query "HKLM\\SYSTEM\\CurrentControlSet\\Control\\DeviceGuard" /v EnableVirtualizationBasedSecurity');
    if (vbsReg && vbsReg.includes('0x1')) details.virtualizationBasedSecurity = 'Enabled';
  } catch {
    // Ignored
  }

  // TimeZone
  try {
    const tzReg = execSafe('reg query "HKLM\\SYSTEM\\CurrentControlSet\\Control\\TimeZoneInformation" /v TimeZoneKeyName');
    const tzMatch = tzReg ? tzReg.match(/TimeZoneKeyName\s+REG_SZ\s+(.+)/i) : null;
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
 * Windows GPU Graphics Controller Detection with Driver Details & VRAM
 */
function getWindowsGraphics() {
  const gpus = [];
  try {
    const classGuid = '{4d36e968-e325-11ce-bfc1-08002be10318}';
    const regDesc = execSafe(`reg query HKLM\\SYSTEM\\CurrentControlSet\\Control\\Class\\${classGuid} /v DriverDesc /s`);
    if (regDesc) {
      const matches = regDesc.matchAll(/HKEY_LOCAL_MACHINE\\SYSTEM\\CurrentControlSet\\Control\\Class\\\{4d36e968-e325-11ce-bfc1-08002be10318\}\\(0\d+)\r?\n\s+DriverDesc\s+REG_SZ\s+(.+)/gi);
      for (const m of matches) {
        const subIndex = m[1];
        const desc = m[2].trim();
        if (!desc || desc.toLowerCase().includes('remote') || desc.toLowerCase().includes('mirroring')) continue;

        // Query detailed attributes for this specific adapter
        const subKey = `HKLM\\SYSTEM\\CurrentControlSet\\Control\\Class\\${classGuid}\\${subIndex}`;
        const subData = execSafe(`reg query ${subKey}`);

        const getVal = (name) => {
          const valMatch = subData.match(new RegExp(`${name}\\s+REG_SZ\\s+(.+)`, 'i'));
          return valMatch ? valMatch[1].trim() : '';
        };

        const provider = getVal('ProviderName');
        const driverVersion = getVal('DriverVersion');
        const driverDate = getVal('DriverDate');

        let vram = 'Dynamic / Shared';
        const qwMatch = subData.match(/HardwareInformation\.qwMemorySize\s+REG_QWORD\s+0x([0-9a-fA-F]+)/i);
        const memMatch = subData.match(/HardwareInformation\.MemorySize\s+REG_DWORD\s+0x([0-9a-fA-F]+)/i);
        if (qwMatch) {
          const bytes = parseInt(qwMatch[1], 16);
          if (bytes > 0 && bytes < 100 * 1024 * 1024 * 1024) vram = formatBytes(bytes);
        } else if (memMatch) {
          const bytes = parseInt(memMatch[1], 16);
          if (bytes > 0 && bytes < 100 * 1024 * 1024 * 1024) vram = formatBytes(bytes);
        }

        if (!gpus.some(g => g.model === desc)) {
          gpus.push({
            model: desc,
            vendor: getVendorFromName(desc) || provider,
            driverVersion: driverVersion || 'N/A',
            driverDate: driverDate || 'N/A',
            vram
          });
        }
      }
    }
  } catch {
    // Graceful fallback
  }
  return gpus;
}

/**
 * Windows Display / Monitor Detection via PrimaryScreen Bounds
 */
function getWindowsDisplays() {
  const displays = [];
  try {
    const psOpts = { timeout: 6000 };
    const bounds = execSafe('powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Screen]::PrimaryScreen.Bounds.ToString()"', psOpts);
    const bits = execSafe('powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Screen]::PrimaryScreen.BitsPerPixel"', psOpts);
    const dev = execSafe('powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.Screen]::PrimaryScreen.DeviceName"', psOpts);

    if (bounds) {
      const wMatch = bounds.match(/Width=(\d+)/i);
      const hMatch = bounds.match(/Height=(\d+)/i);
      if (wMatch && hMatch) {
        displays.push({
          deviceName: dev || '\\\\.\\DISPLAY1',
          resolution: `${wMatch[1]}x${hMatch[1]}`,
          colorDepth: bits ? `${bits}-bit` : '32-bit',
          isPrimary: true
        });
      }
    }
  } catch {
    // Ignored
  }
  return displays;
}

/**
 * Windows Audio Device Detection
 */
function getWindowsAudio() {
  const audio = [];
  try {
    const regOut = execSafe('reg query "HKLM\\SYSTEM\\CurrentControlSet\\Control\\Class\\{4d36e96c-e325-11ce-bfc1-08002be10318}" /s /v DriverDesc');
    if (regOut) {
      const matches = regOut.matchAll(/DriverDesc\s+REG_SZ\s+(.+)/gi);
      for (const m of matches) {
        if (m && m[1]) {
          const name = m[1].trim();
          if (name && !audio.includes(name) && !name.toLowerCase().includes('proxy')) {
            audio.push(name);
          }
        }
      }
    }
  } catch {
    // Ignored
  }
  return audio;
}

/**
 * Windows Physical Disk Hardware (NVMe / SSD / HDD)
 */
function getWindowsPhysicalDisks() {
  const disks = [];
  try {
    const scsiReg = execSafe('reg query "HKLM\\HARDWARE\\DEVICEMAP\\Scsi" /s');
    if (scsiReg) {
      const idMatches = scsiReg.matchAll(/Identifier\s+REG_SZ\s+(.+)/gi);
      const snMatches = scsiReg.matchAll(/SerialNumber\s+REG_SZ\s+(.+)/gi);
      const ids = Array.from(idMatches, m => m[1].trim());
      const sns = Array.from(snMatches, m => m[1].trim().replace(/\.$/, ''));

      for (let i = 0; i < ids.length; i++) {
        if (!disks.some(d => d.model === ids[i])) {
          disks.push({
            model: ids[i],
            serial: sns[i] || 'N/A'
          });
        }
      }
    }
  } catch {
    // Ignored
  }
  return disks;
}

/**
 * Windows Battery Detection
 */
function getWindowsBattery() {
  try {
    const psOpts = { timeout: 6000 };
    const percentStr = execSafe('powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SystemInformation]::PowerStatus.BatteryLifePercent"', psOpts);
    const statusStr = execSafe('powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SystemInformation]::PowerStatus.PowerLineStatus.ToString()"', psOpts);
    const chargeStr = execSafe('powershell -NoProfile -Command "Add-Type -AssemblyName System.Windows.Forms; [System.Windows.Forms.SystemInformation]::PowerStatus.BatteryChargeStatus.ToString()"', psOpts);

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
 * macOS Deep Telemetry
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
    secureBoot: '',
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
      // Flush a trailing adapter with no Vendor/blank terminator line.
      if (currentChipset && !gpus.some(g => g.model === currentChipset)) {
        gpus.push({
          model: currentChipset,
          vram: currentVram || 'Shared',
          vendor: getVendorFromName(currentChipset)
        });
      }
    }
  } catch {
    // Graceful fallback
  }
  return gpus;
}

/**
 * macOS Display / Monitor Detection (Resolution, Retina, Bit Depth)
 */
function getDarwinDisplays() {
  const displays = [];
  try {
    const profiler = execSafe('system_profiler SPDisplaysDataType');
    if (profiler) {
      const displayBlocks = profiler.split(/\r?\n\s{4,8}(?=[A-Za-z0-9\s]+:\r?\n\s{6,10}Resolution:)/);
      for (const block of displayBlocks) {
        const resMatch = block.match(/Resolution:\s+(\d+)\s*x\s*(\d+)/i);
        if (resMatch) {
          const isRetina = /Retina/i.test(block);
          const isMain = /Main Display:\s*Yes/i.test(block) || /Primary/i.test(block) || displays.length === 0;
          const depthMatch = block.match(/UI Looks like [^:]+:\s*([^\r\n]+)/i) || block.match(/Depth:\s*([^\r\n]+)/i);
          displays.push({
            deviceName: 'Apple Built-in / External Display',
            resolution: `${resMatch[1]}x${resMatch[2]}${isRetina ? ' (Retina)' : ''}`,
            colorDepth: depthMatch ? depthMatch[1].trim() : '32-bit',
            isPrimary: isMain
          });
        }
      }
    }
  } catch {
    // Ignored
  }
  return displays;
}

/**
 * macOS Audio Output & Input Devices
 */
function getDarwinAudio() {
  const audio = [];
  try {
    const profiler = execSafe('system_profiler SPAudioDataType');
    if (profiler) {
      const matches = profiler.matchAll(/_name:\s*([^\r\n]+)/gi);
      for (const m of matches) {
        const name = m[1].trim();
        if (name && !audio.includes(name)) {
          audio.push(name);
        }
      }
    }
  } catch {
    // Ignored
  }
  return audio;
}

/**
 * macOS Physical Storage Disks & Media (NVMe / Apple Fabric / External)
 */
function getDarwinPhysicalDisks() {
  const disks = [];
  try {
    const diskutil = execSafe('diskutil list -plist');
    const profiler = execSafe('system_profiler SPNVMeDataType SPStorageDataType');
    if (profiler) {
      const devMatches = profiler.matchAll(/Device Model:\s*([^\r\n]+)/gi);
      const serMatches = profiler.matchAll(/Serial Number:\s*([^\r\n]+)/gi);
      const devs = Array.from(devMatches, m => m[1].trim());
      const sers = Array.from(serMatches, m => m[1].trim());
      for (let i = 0; i < devs.length; i++) {
        if (!disks.some(d => d.model === devs[i])) {
          disks.push({
            model: devs[i],
            serial: sers[i] || 'N/A'
          });
        }
      }
    }
  } catch {
    // Ignored
  }
  return disks;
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
    chassisType: '',
    productUuid: '',
    secureBoot: 'Unknown'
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
    details.productUuid = readFileSafe('/sys/class/dmi/id/product_uuid');

    // Secure boot check on Linux
    const mokutil = execSafe('mokutil --sb-state');
    if (mokutil && mokutil.includes('SecureBoot enabled')) details.secureBoot = 'Enabled';
    else if (mokutil && mokutil.includes('SecureBoot disabled')) details.secureBoot = 'Disabled';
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
 * Linux Audio Devices via ALSA & PulseAudio / PipeWire
 */
function getLinuxAudio() {
  const audio = [];
  try {
    const asound = readFileSafe('/proc/asound/cards');
    if (asound) {
      const matches = asound.matchAll(/\d+\s+\[[^\]]+\]:\s+([^\r\n]+)/g);
      for (const m of matches) {
        const name = m[1].trim();
        if (name && !audio.includes(name)) audio.push(name);
      }
    }
  } catch {
    // Ignored
  }
  return audio;
}

/**
 * Linux Display / Monitor Detection via xrandr & sysfs DRM
 */
function getLinuxDisplays() {
  const displays = [];
  try {
    const xrandr = execSafe('xrandr --current');
    if (xrandr) {
      const matches = xrandr.matchAll(/(\S+)\s+connected\s+(primary\s+)?(\d+x\d+)/g);
      for (const m of matches) {
        displays.push({
          deviceName: m[1],
          resolution: m[3],
          isPrimary: Boolean(m[2])
        });
      }
    }

    // Fallback: DRM modes via sysfs
    if (displays.length === 0 && fs && typeof fs.readdirSync === 'function') {
      const drmPath = '/sys/class/drm';
      if (fs.existsSync && fs.existsSync(drmPath)) {
        const entries = fs.readdirSync(drmPath);
        for (const entry of entries) {
          const status = readFileSafe(`${drmPath}/${entry}/status`);
          if (status === 'connected') {
            const mode = readFileSafe(`${drmPath}/${entry}/modes`).split('\n')[0];
            if (mode) {
              displays.push({
                deviceName: entry,
                resolution: mode.trim(),
                isPrimary: displays.length === 0
              });
            }
          }
        }
      }
    }
  } catch {
    // Ignored
  }
  return displays;
}

/**
 * Linux Physical Block Devices
 */
function getLinuxPhysicalDisks() {
  const disks = [];
  try {
    const lsblk = execSafe('lsblk -d -o NAME,MODEL,SERIAL,SIZE,TYPE -P');
    if (lsblk) {
      const lines = lsblk.split('\n');
      for (const line of lines) {
        if (line.includes('TYPE="disk"')) {
          const getVal = (name) => {
            const m = line.match(new RegExp(`${name}="([^"]*)"`));
            return m ? m[1] : '';
          };
          const model = getVal('MODEL');
          if (model) {
            disks.push({
              model,
              name: getVal('NAME'),
              serial: getVal('SERIAL') || 'N/A',
              size: getVal('SIZE')
            });
          }
        }
      }
    }
  } catch {
    // Ignored
  }
  return disks;
}

/**
 * Linux Battery Detection via /sys/class/power_supply
 */
function getLinuxBattery() {
  try {
    const powerDir = '/sys/class/power_supply';
    if (fs && typeof fs.readdirSync === 'function' && fs.existsSync && fs.existsSync(powerDir)) {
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
 * Generic Unix fallback (BSD and any other POSIX platform).
 * Best-effort via uname/sysctl; missing tools simply yield empty fields.
 */
function getGenericPlatform() {
  const details = {
    distro: 'Unix',
    distroVersion: '',
    prettyName: '',
    codename: '',
    kernelVersion: (os.release && typeof os.release === 'function' && os.release()) || '',
    architecture: (os.arch && typeof os.arch === 'function' && os.arch()) || '',
    systemManufacturer: 'Unknown',
    systemModel: 'Unknown',
    biosVendor: '',
    biosVersion: '',
    biosDate: '',
    boardVendor: '',
    boardName: '',
    chassisType: '',
    productUuid: '',
    secureBoot: 'Unknown'
  };

  try {
    const unameS = execSafe('uname -s');
    const unameR = execSafe('uname -r');
    const unameM = execSafe('uname -m');
    if (unameS) details.distro = unameS;
    if (unameR) details.kernelVersion = unameR;
    if (unameM) details.architecture = unameM;
    details.prettyName = [unameS, unameR].filter(Boolean).join(' ') || details.distro;

    // BSD sysctl values (absent on platforms without sysctl -> empty strings)
    const vendor = execSafe('sysctl -n hw.vendor');
    const model = execSafe('sysctl -n hw.model');
    const product = execSafe('sysctl -n hw.product.name');
    if (vendor && vendor !== 'hw.vendor:') details.systemManufacturer = vendor;
    const resolvedModel = product || model;
    if (resolvedModel && resolvedModel !== 'hw.model:') details.systemModel = resolvedModel;
    const biosModel = execSafe('sysctl -n hw.acpi.bios.model');
    if (biosModel) details.biosVersion = biosModel;
  } catch {
    // Graceful fallback: uname/sysctl unavailable
  }

  return details;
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
};
