#!/usr/bin/env node
/**
 * Build the site for 花生壳 Drop and update the published resource in place.
 *
 * Why this script exists — Drop's static host has three quirks that silently
 * break a default Astro build:
 *   1. A resource is reachable two ways: https://<code>.gicp.fun/ (subdomain
 *      root) and https://gicp.fun/s/<code>/ (shared domain + path). Root-relative
 *      assets work on the first but 404 on the second, so assets are emitted
 *      under the /s/<code>/ prefix — that resolves on BOTH forms.
 *   2. Directory indexes only work for "/" — /method/ returns an empty body.
 *      Hence `build.format: 'file'` in astro.config.mjs (pages are *.html).
 *   3. `file-hosting update` accepts a .zip, not a directory, and the archive
 *      must use forward-slash entry names.
 *
 * Usage: pnpm deploy:drop
 */
import { spawnSync } from 'node:child_process';
import { deflateRawSync } from 'node:zlib';
import { readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { join, relative, sep } from 'node:path';

const SITE_ORIGIN = process.env.DROP_SITE_ORIGIN ?? 'https://gicp.fun';
const BASE_PATH = process.env.DROP_BASE_PATH ?? '/s/8wh4w2/';
const PUBLIC_URL = `${SITE_ORIGIN}${BASE_PATH}`;
const RESOURCE_ID = process.env.DROP_RESOURCE_ID ?? '1797583995812658223';
const DIST_DIR = 'dist';
const ZIP_PATH = 'dist-upload.zip';

/** Run a command line, inheriting stdio, and abort the deploy on failure. */
function run(commandLine, env = {}) {
  const result = spawnSync(commandLine, {
    stdio: 'inherit',
    shell: true,
    env: { ...process.env, ...env },
  });
  if (result.status !== 0) {
    console.error(`\n✗ "${commandLine}" exited with ${result.status}`);
    process.exit(result.status ?? 1);
  }
}

/** Recursively collect files as POSIX-named entries. */
function collectFiles(root) {
  const entries = [];
  const walk = (dir) => {
    for (const name of readdirSync(dir, { withFileTypes: true })) {
      const full = join(dir, name.name);
      if (name.isDirectory()) walk(full);
      else entries.push({ name: relative(root, full).split(sep).join('/'), data: readFileSync(full) });
    }
  };
  walk(root);
  return entries;
}

const CRC_TABLE = (() => {
  const table = new Int32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    table[i] = c;
  }
  return table;
})();

function crc32(buffer) {
  let c = -1;
  for (let i = 0; i < buffer.length; i += 1) c = CRC_TABLE[(c ^ buffer[i]) & 0xff] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

function dosTimestamp(date) {
  return {
    time: (date.getHours() << 11) | (date.getMinutes() << 5) | (date.getSeconds() >> 1),
    date: ((date.getFullYear() - 1980) << 9) | ((date.getMonth() + 1) << 5) | date.getDate(),
  };
}

/** Write a zip archive (deflate) with forward-slash entry names. */
function writeZip(outPath, files) {
  const { time, date } = dosTimestamp(new Date());
  const localParts = [];
  const centralParts = [];
  let offset = 0;

  for (const { name, data } of files) {
    const nameBuffer = Buffer.from(name, 'utf8');
    const compressed = deflateRawSync(data);
    const checksum = crc32(data);

    const local = Buffer.alloc(30);
    local.writeUInt32LE(0x04034b50, 0);
    local.writeUInt16LE(20, 4);
    local.writeUInt16LE(0x0800, 6); // UTF-8 names
    local.writeUInt16LE(8, 8); // deflate
    local.writeUInt16LE(time, 10);
    local.writeUInt16LE(date, 12);
    local.writeUInt32LE(checksum, 14);
    local.writeUInt32LE(compressed.length, 18);
    local.writeUInt32LE(data.length, 22);
    local.writeUInt16LE(nameBuffer.length, 26);
    local.writeUInt16LE(0, 28);
    localParts.push(local, nameBuffer, compressed);

    const central = Buffer.alloc(46);
    central.writeUInt32LE(0x02014b50, 0);
    central.writeUInt16LE(20, 4);
    central.writeUInt16LE(20, 6);
    central.writeUInt16LE(0x0800, 8);
    central.writeUInt16LE(8, 10);
    central.writeUInt16LE(time, 12);
    central.writeUInt16LE(date, 14);
    central.writeUInt32LE(checksum, 16);
    central.writeUInt32LE(compressed.length, 20);
    central.writeUInt32LE(data.length, 24);
    central.writeUInt16LE(nameBuffer.length, 28);
    central.writeUInt32LE(offset, 42);

    centralParts.push(central, nameBuffer);
    offset += local.length + nameBuffer.length + compressed.length;
  }

  const centralBuffer = Buffer.concat(centralParts);
  const end = Buffer.alloc(22);
  end.writeUInt32LE(0x06054b50, 0);
  end.writeUInt16LE(files.length, 8);
  end.writeUInt16LE(files.length, 10);
  end.writeUInt32LE(centralBuffer.length, 12);
  end.writeUInt32LE(offset, 16);

  writeFileSync(outPath, Buffer.concat([...localParts, centralBuffer, end]));
}

run('pnpm build', { PUBLIC_SITE_URL: SITE_ORIGIN, BASE_PATH });

const files = collectFiles(DIST_DIR);
const entry = files.find((file) => file.name === 'index.html');
if (!entry) {
  console.error('✗ dist/index.html is missing — cannot publish a site without an entry file.');
  process.exit(1);
}
writeZip(ZIP_PATH, files);
console.log(`\nPackaged ${files.length} files into ${ZIP_PATH}`);

run(
  `npx --yes @aweray/hsk-cli@0.11.25 file-hosting update ${ZIP_PATH}` +
    ` --resource-id ${RESOURCE_ID} --yes --format json`,
);

rmSync(ZIP_PATH, { force: true });
console.log(`\n✓ Live at ${PUBLIC_URL}`);
