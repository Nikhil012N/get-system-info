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
  getWindowsBattery,
  getDarwinPlatform,
  getDarwinGraphics,
  getDarwinBattery,
  getLinuxPlatform,
  getLinuxGraphics,
  getLinuxBattery
} = require('./platforms');

const { formatTable } = require('./formatter');
const { formatBytes, formatUptime } = require('./utils');

module.exports = {
  getSystemInfo,
  getCpuInfo,
  getMemoryInfo,
  getDiskInfo,
  getNetworkInfo,
  getWindowsPlatform,
  getWindowsGraphics,
  getWindowsBattery,
  getDarwinPlatform,
  getDarwinGraphics,
  getDarwinBattery,
  getLinuxPlatform,
  getLinuxGraphics,
  getLinuxBattery,
  formatTable,
  formatBytes,
  formatUptime
};
