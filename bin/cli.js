#!/usr/bin/env node
'use strict';

const fs = require('fs');
const path = require('path');
const { getSystemInfo } = require('../src/collector');
const { formatTable, colors } = require('../src/formatter');

// Process-wide uncaught exception & unhandled rejection handlers
process.on('uncaughtException', (err) => {
  console.error(`\n${colors.bold}${colors.red || ''}Fatal Error:${colors.reset} ${err && err.message ? err.message : String(err)}`);
  process.exit(1);
});

process.on('unhandledRejection', (reason) => {
  console.error(`\n${colors.bold}${colors.red || ''}Unhandled Rejection:${colors.reset} ${reason}`);
  process.exit(1);
});

const args = process.argv.slice(2);

function printHelp() {
  console.log(`
${colors.bold}${colors.green}get-system-info (gsi)${colors.reset} - Zero-dependency enterprise system information CLI

${colors.bold}USAGE:${colors.reset}
  get-system-info [options]
  gsi [options]

${colors.bold}OPTIONS:${colors.reset}
  -j, --json          Output full raw system info as JSON
  -s, --summary       Output human-readable summary table (default)
  -w, --msinfo        Show Windows msinfo32 style detailed report
  -o, --output <file> Save report to file (supports .json or .txt format)
  -c, --compact       Compress/minify JSON output for network transmission
  -h, --help          Show help message
  -v, --version       Show package version

${colors.bold}EXAMPLES:${colors.reset}
  $ gsi
  $ gsi --json
  $ gsi --json --compact
  $ gsi --output sysinfo.json
  $ gsi --msinfo
`);
}

function printVersion() {
  try {
    const pkg = require('../package.json');
    console.log(`${pkg.name} v${pkg.version}`);
  } catch {
    console.log('get-system-info v1.0.0');
  }
}

function run() {
  let isJson = false;
  let isCompact = false;
  let isMsinfo = false;
  let outputFile = null;

  for (let i = 0; i < args.length; i++) {
    const arg = args[i];

    if (arg === '-h' || arg === '--help') {
      printHelp();
      process.exit(0);
    }
    if (arg === '-v' || arg === '--version') {
      printVersion();
      process.exit(0);
    }
    if (arg === '-j' || arg === '--json') {
      isJson = true;
      continue;
    }
    if (arg === '-c' || arg === '--compact') {
      isCompact = true;
      isJson = true;
      continue;
    }
    if (arg === '-w' || arg === '--msinfo') {
      isMsinfo = true;
      continue;
    }
    if (arg === '-s' || arg === '--summary') {
      isJson = false;
      continue;
    }
    if (arg === '-o' || arg === '--output') {
      if (i + 1 >= args.length || args[i + 1].startsWith('-')) {
        console.error(`${colors.bold}Error:${colors.reset} Flag '${arg}' requires a valid filename destination.`);
        process.exit(1);
      }
      outputFile = args[++i];
      continue;
    }

    // Handle unknown options gracefully
    if (arg.startsWith('-')) {
      console.error(`${colors.bold}Warning:${colors.reset} Unrecognized option '${arg}'. Use --help for available options.`);
    }
  }

  let info;
  try {
    info = getSystemInfo();
  } catch (err) {
    console.error(`${colors.bold}Error collecting system information:${colors.reset} ${err.message}`);
    process.exit(1);
  }

  let outputText = '';
  try {
    if (isJson) {
      outputText = isCompact ? JSON.stringify(info) : JSON.stringify(info, null, 2);
    } else {
      outputText = formatTable(info, isMsinfo);
    }
  } catch (err) {
    console.error(`${colors.bold}Formatting Error:${colors.reset} ${err.message}`);
    process.exit(1);
  }

  if (outputFile) {
    try {
      const resolvedPath = path.resolve(outputFile);
      const parentDir = path.dirname(resolvedPath);

      if (!fs.existsSync(parentDir)) {
        fs.mkdirSync(parentDir, { recursive: true });
      }

      // Strip ANSI color escape codes when writing to text/json files
      const cleanText = isJson ? outputText : outputText.replace(/\x1b\[[0-9;]*m/g, '');
      fs.writeFileSync(resolvedPath, cleanText, 'utf8');
      console.log(`System report successfully generated and saved to: ${resolvedPath}`);
    } catch (err) {
      console.error(`${colors.bold}Error saving file to '${outputFile}':${colors.reset} ${err.message}`);
      process.exit(1);
    }
  } else {
    // Write directly to stdout, handle broken pipe gracefully (e.g. piped to `head`)
    try {
      process.stdout.write(outputText + '\n');
    } catch (err) {
      if (err.code !== 'EPIPE') {
        console.error(`Output error: ${err.message}`);
      }
    }
  }
}

run();
