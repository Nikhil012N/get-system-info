# get-system-info (gsi)

Zero-dependency, cross-platform system and hardware information for Node.js, Bun, Deno, and Electron (main process). It collects operating-system, CPU, memory, GPU, display, audio, storage, network, and battery details on Windows, macOS, Linux, and BSD, and prints them as a readable table or JSON.

The library never throws for missing tools or permissions: unavailable fields come back as `Unknown`, `N/A`, an empty array, or `null`, and collection continues with whatever the system exposes.

## Features

- **No dependencies** — only Node.js core modules (`os`, `fs`, `child_process`).
- **Per-platform detail, with graceful fallback**
  - Windows: BIOS/base-board info, Windows edition/build, Secure Boot and VBS state, GPU driver version/date and VRAM, displays, audio devices, physical disks, and battery (via PowerShell).
  - macOS: model identifier, build version, CPU caches, GPUs/VRAM, displays, SIP status, serial number, hardware UUID, and battery (via `sysctl`, `system_profiler`, `pmset`).
  - Linux: distribution and kernel, DMI/board info, CPU cores and caches, swap, GPUs (`lspci` if present), displays (`xrandr`/DRM), physical disks (`lsblk` if present), and battery (sysfs).
  - BSD and other Unix systems: best-effort data via `uname`/`sysctl`/`df`; fields the platform does not expose are reported as `Unknown`/`N/A`.
- **Output formats** — summary table (default), pretty JSON (`--json`), compact single-line JSON (`--compact`), and export to a `.json` or `.txt` file (`--output`).
- **Resilient by design** — every external command runs with a timeout and is wrapped; missing binaries, VMs, headless servers, and containers simply yield fewer fields instead of crashing.

## Requirements

- Node.js `>=14` (see `engines` in `package.json`). Mounted-drive usage uses `fs.statfsSync`, so on very old Node versions without it the storage list may be empty.
- Optional system tools (all built in except where noted): Windows PowerShell (for battery/display details), macOS `sysctl`/`system_profiler`/`pmset`, Linux `lspci`, `xrandr`, `lsblk`, `mokutil` if installed. Absent tools only reduce detail.

Works on Node.js, Bun (`bunx get-system-info`), Deno via the npm specifier (e.g. `deno run --allow-all npm:get-system-info`), and Electron's main process. It is a synchronous API: calls block while they run external commands, which can take a few seconds on Windows (PowerShell startup). Run it off the main thread if that matters.

## Installation

```bash
# Run without installing
npx get-system-info

# Install globally
npm install -g get-system-info

# Install as a project dependency
npm install get-system-info
```

## CLI usage

```text
Usage:
  get-system-info [options]
  gsi [options]

Options:
  -s, --summary       Human-readable summary table (default)
  -j, --json          Output full system info as JSON
  -c, --compact       Compact (minified) JSON; implies --json
  -w, --msinfo        Ensure the platform-details section is shown
  -o, --output <file> Save report to file (.json or .txt); also --output=<file>
  -h, --help          Show help
  -v, --version       Show version
```

Short flags can be combined (e.g. `-jc`). Unknown options print a warning to stderr and are ignored. Set `NO_COLOR` to disable colors in the table; piped/file output never contains color codes.

```bash
gsi                              # summary table
gsi --json                       # pretty JSON
gsi --json --compact             # single-line JSON (for pipes/logging)
gsi --output system-report.txt   # table to file (parent folders are created)
gsi --json --output=report.json  # JSON to file
```

## Programmatic API

CommonJS:

```js
const { getSystemInfo } = require('get-system-info');

const info = getSystemInfo();
console.log(info.system.osName);
console.log(info.hardware.processor.model);
console.log(info.hardware.memory.totalFormatted);
console.log(info.storage);
```

ES modules (default import of the CommonJS entry point):

```js
import pkg from 'get-system-info';
const { getSystemInfo } = pkg;
```

### Exported functions

| Function | Returns |
| --- | --- |
| `getSystemInfo()` | Full report object (schema below) |
| `getCpuInfo()` | CPU model, vendor, cores, speed, cache sizes |
| `getMemoryInfo()` | RAM totals/usage and swap where available |
| `getDiskInfo()` | Mounted drives/volumes with usage |
| `getNetworkInfo()` | Non-loopback interfaces (name, family, address, MAC, CIDR) |
| `formatTable(info[, options])` | Human-readable report string; `options.msinfo` forces the platform section. Never throws. |
| `formatBytes(bytes)`, `formatUptime(seconds)` | Formatting helpers |
| `getWindows*`, `getDarwin*`, `getLinux*`, `getGenericPlatform()` | Platform-specific collectors (each returns empty/`null` defaults off its platform) |
| `execSafe(cmd[, options])`, `readFileSafe(path)` | Safe command/file helpers that return `''` instead of throwing |

### `getSystemInfo()` shape

```json
{
  "system":    { "hostName": "...", "osName": "...", "osPlatform": "win32", "systemManufacturer": "...", "biosVersion": "...", "uptime": "...", "currentUser": "..." },
  "hardware":  { "processor": {}, "memory": {}, "graphics": [], "displays": [], "audio": [], "physicalDisks": [], "battery": null },
  "storage":   [],
  "network":   [],
  "platformSpecific": {},
  "runtime":   { "engine": "Node.js", "nodeVersion": "...", "pid": 0 },
  "timestamp": "2026-01-01T00:00:00.000Z"
}
```

Missing hardware (for example, no battery on a desktop, or no GPU details in a VM) is represented by `null` or an empty array, not an exception.

## Development

```bash
npm test     # runs test/test.js (utility, collector, schema, CLI, and resilience tests)
npm start    # runs the CLI
```

## Troubleshooting

- **First run is slow on Windows** — battery/display details start PowerShell; this is expected and the calls are time-bounded.
- **Empty GPU/display lists** — common on headless servers, VMs, and containers where the OS exposes no adapter; storage/network/CPU/memory are still collected.
- **`battery: null`** — normal on desktops and servers without a battery.
- **Some Linux fields are `Unknown`** — install the optional tools listed under Requirements, or accept the reduced detail; collection will not fail either way.

## License

MIT © Nikhil — see [LICENSE](LICENSE).
