'use strict';

const {
  getSystemInfo,
  getCpuInfo,
  getMemoryInfo,
  getDiskInfo,
  getNetworkInfo
} = require('./collector');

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

const { formatTable } = require('./formatter');
const { formatBytes, formatUptime, execSafe, readFileSafe } = require('./utils');

module.exports = {
  getSystemInfo,
  getCpuInfo,
  getMemoryInfo,
  getDiskInfo,
  getNetworkInfo,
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
  getGenericPlatform,
  formatTable,
  formatBytes,
  formatUptime,
  execSafe,
  readFileSafe
};
