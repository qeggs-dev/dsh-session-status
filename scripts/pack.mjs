#!/usr/bin/env node
/** Build the installable plugin tgz and the agent-facing skill bundle zip. */
import { mkdirSync, readFileSync, writeFileSync, statSync } from 'node:fs'
import { join, dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'
import { gzipSync, deflateRawSync } from 'node:zlib'

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..')
const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'))
const OUT = join(ROOT, 'dist')
mkdirSync(OUT, { recursive: true })

const files = [
  'package.json', 'index.js', 'client.js', 'lib/activity.js', 'cordis.patch.yml',
  'locale/en.json', 'locale/zh.json', 'icon.svg', 'README.md', 'SKILL.md', 'LICENSE',
  'docs/usage.md', 'docs/design.md', 'docs/boundaries.md', 'docs/verification.md',
]

function writeOctal(buf, offset, length, value) {
  const text = value.toString(8).padStart(length - 1, '0')
  buf.write(text.slice(-(length - 1)) + '\0', offset, length, 'ascii')
}

function tarHeader(name, size, mtime) {
  const buf = Buffer.alloc(512)
  buf.write(name, 0, 100, 'utf8')
  writeOctal(buf, 100, 8, 0o644)
  writeOctal(buf, 108, 8, 0)
  writeOctal(buf, 116, 8, 0)
  writeOctal(buf, 124, 12, size)
  writeOctal(buf, 136, 12, mtime)
  buf.fill(0x20, 148, 156)
  buf[156] = 0x30 // regular file
  buf.write('ustar\0', 257, 6, 'ascii')
  buf.write('00', 263, 2, 'ascii')
  let sum = 0
  for (const byte of buf) sum += byte
  buf.write(sum.toString(8).padStart(6, '0') + '\0 ', 148, 8, 'ascii')
  return buf
}

function makeTarGz() {
  const chunks = []
  for (const relative of files.sort()) {
    const full = join(ROOT, relative)
    const data = readFileSync(full)
    const mtime = Math.floor(statSync(full).mtimeMs / 1000)
    const name = 'package/' + relative
    if (Buffer.byteLength(name) > 100) throw new Error('tar path too long: ' + name)
    chunks.push(tarHeader(name, data.length, mtime), data, Buffer.alloc((512 - (data.length % 512)) % 512))
  }
  chunks.push(Buffer.alloc(1024))
  return gzipSync(Buffer.concat(chunks), { level: 9 })
}

const CRC_TABLE = new Uint32Array(256)
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  CRC_TABLE[n] = c >>> 0
}
function crc32(b) {
  let c = 0xffffffff
  for (let i = 0; i < b.length; i++) c = CRC_TABLE[(c ^ b[i]) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function dosNow() {
  const d = new Date()
  const time = (d.getHours() << 11) | (d.getMinutes() << 5) | (d.getSeconds() >> 1)
  const date = ((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()
  return { time, date }
}

function makeZip(entries) {
  const { time, date } = dosNow()
  const local = []
  const central = []
  let offset = 0
  for (const { name, data } of entries) {
    const nameBytes = Buffer.from(name, 'utf8')
    const compressed = deflateRawSync(data, { level: 9 })
    const crc = crc32(data)
    const lh = Buffer.alloc(30)
    lh.writeUInt32LE(0x04034b50, 0)
    lh.writeUInt16LE(20, 4)
    lh.writeUInt16LE(0x0800, 6)
    lh.writeUInt16LE(8, 8)
    lh.writeUInt16LE(time, 10)
    lh.writeUInt16LE(date, 12)
    lh.writeUInt32LE(crc, 14)
    lh.writeUInt32LE(compressed.length, 18)
    lh.writeUInt32LE(data.length, 22)
    lh.writeUInt16LE(nameBytes.length, 26)
    local.push(lh, nameBytes, compressed)
    const ch = Buffer.alloc(46)
    ch.writeUInt32LE(0x02014b50, 0)
    ch.writeUInt16LE(20, 4)
    ch.writeUInt16LE(20, 6)
    ch.writeUInt16LE(0x0800, 8)
    ch.writeUInt16LE(8, 10)
    ch.writeUInt16LE(time, 12)
    ch.writeUInt16LE(date, 14)
    ch.writeUInt32LE(crc, 16)
    ch.writeUInt32LE(compressed.length, 20)
    ch.writeUInt32LE(data.length, 24)
    ch.writeUInt16LE(nameBytes.length, 28)
    ch.writeUInt32LE(offset, 42)
    central.push(ch, nameBytes)
    offset += 30 + nameBytes.length + compressed.length
  }
  const cd = Buffer.concat(central)
  const end = Buffer.alloc(22)
  end.writeUInt32LE(0x06054b50, 0)
  end.writeUInt16LE(entries.length, 8)
  end.writeUInt16LE(entries.length, 10)
  end.writeUInt32LE(cd.length, 12)
  end.writeUInt32LE(offset, 16)
  return Buffer.concat([...local, cd, end])
}

const tgzName = pkg.name.replace(/^@[^/]+\//, '') + '-' + pkg.version + '.tgz'
const tgzPath = join(OUT, tgzName)
const tgz = makeTarGz()
writeFileSync(tgzPath, tgz)

const prefix = 'dsh-session-status'
const skillEntries = [
  { name: prefix + '/SKILL.md', data: readFileSync(join(ROOT, 'SKILL.md')) },
  { name: prefix + '/references/usage.md', data: readFileSync(join(ROOT, 'docs/usage.md')) },
  { name: prefix + '/references/design.md', data: readFileSync(join(ROOT, 'docs/design.md')) },
  { name: prefix + '/references/boundaries.md', data: readFileSync(join(ROOT, 'docs/boundaries.md')) },
  { name: prefix + '/references/verification.md', data: readFileSync(join(ROOT, 'docs/verification.md')) },
  { name: prefix + '/plugin/' + tgzName, data: tgz },
]
const zipName = 'dsh-session-status-skill-' + pkg.version + '.zip'
const zipPath = join(OUT, zipName)
writeFileSync(zipPath, makeZip(skillEntries))
process.stdout.write(JSON.stringify({ tgz: tgzPath, tgzBytes: tgz.length, zip: zipPath, zipBytes: statSync(zipPath).size }, null, 2) + '\n')
