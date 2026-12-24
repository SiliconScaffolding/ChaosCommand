/*
 * Copyright (c) 2025-2026 Chaos Cascade
 * Created by: Ren & Ace (Claude Opus 5.5)
 *
 * 🗜️ Just enough ZIP to open two things people actually get handed:
 *   - Tidepool's export, which is an .xlsx (an .xlsx is a zip of XML files), and
 *   - xDrip+'s "Export to CSV" (SiDiary), which saves a .zip with one .csv inside.
 *
 * Reads "stored" and "deflate" entries (the only two methods those use), unpacking
 * deflate with the browser's own DecompressionStream. Nothing is sent anywhere, and
 * there's no library to keep patched.
 */

export interface ZipEntry {
  name: string
  read: () => Promise<Uint8Array>
}

const u16 = (b: Uint8Array, o: number) => b[o] | (b[o + 1] << 8)
const u32 = (b: Uint8Array, o: number) => (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0

export function looksLikeZip(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b && bytes[2] === 0x03 && bytes[3] === 0x04
}

async function inflateRaw(data: Uint8Array): Promise<Uint8Array> {
  const DS = (globalThis as any).DecompressionStream
  if (!DS) throw new Error('This device cannot unpack compressed files.')
  const stream = new Blob([data as BlobPart]).stream().pipeThrough(new DS('deflate-raw'))
  return new Uint8Array(await new Response(stream).arrayBuffer())
}

/** List the files inside a zip. Throws on anything that isn't a readable zip. */
export function listZip(bytes: Uint8Array): ZipEntry[] {
  // End-of-central-directory record: within the last 64 KB + 22 bytes.
  let eocd = -1
  for (let i = bytes.length - 22; i >= Math.max(0, bytes.length - 65_557); i--) {
    if (u32(bytes, i) === 0x06054b50) { eocd = i; break }
  }
  if (eocd < 0) throw new Error('Not a readable zip file.')
  const count = u16(bytes, eocd + 10)
  let p = u32(bytes, eocd + 16)
  const decoder = new TextDecoder()
  const entries: ZipEntry[] = []
  for (let n = 0; n < count; n++) {
    if (u32(bytes, p) !== 0x02014b50) throw new Error('Zip directory is damaged.')
    const method = u16(bytes, p + 10)
    const compSize = u32(bytes, p + 20)
    const nameLen = u16(bytes, p + 28)
    const extraLen = u16(bytes, p + 30)
    const commentLen = u16(bytes, p + 32)
    const localOffset = u32(bytes, p + 42)
    const name = decoder.decode(bytes.subarray(p + 46, p + 46 + nameLen))
    p += 46 + nameLen + extraLen + commentLen
    entries.push({
      name,
      read: async () => {
        if (u32(bytes, localOffset) !== 0x04034b50) throw new Error('Zip entry is damaged.')
        const start = localOffset + 30 + u16(bytes, localOffset + 26) + u16(bytes, localOffset + 28)
        const data = bytes.subarray(start, start + compSize)
        if (method === 0) return data
        if (method === 8) return inflateRaw(data)
        throw new Error('This zip uses a compression method we cannot read.')
      },
    })
  }
  return entries
}

// ── xlsx ─────────────────────────────────────────────────────────────────────

const decodeXml = (s: string) =>
  s.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(+d))
    .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
    .replace(/&amp;/g, '&')

function colIndex(ref: string): number {
  const letters = /^[A-Z]+/.exec(ref)?.[0] ?? 'A'
  let n = 0
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64)
  return n - 1
}

export type Cell = string | number | null

/** Sheet names in an .xlsx, in workbook order. */
export async function xlsxSheetNames(entries: ZipEntry[]): Promise<string[]> {
  const wb = entries.find(e => e.name === 'xl/workbook.xml')
  if (!wb) return []
  const xml = new TextDecoder().decode(await wb.read())
  return [...xml.matchAll(/<sheet\b[^>]*\bname="([^"]*)"/g)].map(m => decodeXml(m[1]))
}

/** Read one sheet of an .xlsx as rows of cells (strings or numbers). null if the sheet isn't there. */
export async function readXlsxSheet(entries: ZipEntry[], sheetName: string): Promise<Cell[][] | null> {
  const text = async (name: string) => {
    const e = entries.find(x => x.name === name)
    return e ? new TextDecoder().decode(await e.read()) : null
  }
  const wb = await text('xl/workbook.xml')
  const rels = await text('xl/_rels/workbook.xml.rels')
  if (!wb || !rels) return null

  const sheetTag = [...wb.matchAll(/<sheet\b[^>]*>/g)].map(m => m[0])
    .find(t => decodeXml(/\bname="([^"]*)"/.exec(t)?.[1] ?? '') === sheetName)
  const rid = sheetTag && /\br:id="([^"]*)"/.exec(sheetTag)?.[1]
  if (!rid) return null
  const relTag = [...rels.matchAll(/<Relationship\b[^>]*>/g)].map(m => m[0]).find(t => new RegExp(`\\bId="${rid}"`).test(t))
  let target = relTag && /\bTarget="([^"]*)"/.exec(relTag)?.[1]
  if (!target) return null
  target = target.startsWith('/') ? target.slice(1) : `xl/${target}`

  const shared: string[] = []
  const ss = await text('xl/sharedStrings.xml')
  if (ss) {
    for (const si of ss.matchAll(/<si>([\s\S]*?)<\/si>/g)) {
      shared.push(decodeXml([...si[1].matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(t => t[1]).join('')))
    }
  }

  const sheet = await text(target)
  if (!sheet) return null
  const rows: Cell[][] = []
  for (const row of sheet.matchAll(/<row\b[^>]*>([\s\S]*?)<\/row>/g)) {
    const cells: Cell[] = []
    for (const c of row[1].matchAll(/<c\b([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
      const attrs = c[1]
      const body = c[2] ?? ''
      const ref = /\br="([A-Z]+)\d*"/.exec(attrs)?.[1]
      const idx = ref ? colIndex(ref) : cells.length
      const type = /\bt="([^"]*)"/.exec(attrs)?.[1]
      const v = /<v>([\s\S]*?)<\/v>/.exec(body)?.[1]
      let value: Cell = null
      if (type === 's' && v != null) value = shared[+v] ?? null
      else if (type === 'inlineStr') value = decodeXml([...body.matchAll(/<t[^>]*>([\s\S]*?)<\/t>/g)].map(t => t[1]).join(''))
      else if (type === 'str' || type === 'e') value = v != null ? decodeXml(v) : null
      else if (v != null) value = Number(v)
      cells[idx] = value
    }
    for (let i = 0; i < cells.length; i++) if (cells[i] === undefined) cells[i] = null
    rows.push(cells)
  }
  return rows
}
