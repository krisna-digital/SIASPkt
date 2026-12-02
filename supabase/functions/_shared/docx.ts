import PizZip from 'npm:pizzip@3.2.0'
import Docxtemplater from 'npm:docxtemplater@3.71.1'
import {
  EMPTY_SIGNATURE_SPACE,
  PLACEHOLDER_LABELS,
  REQUIRED_PLACEHOLDERS,
  SIGNATURE_MARKER,
  type LetterCode,
} from './constants.ts'
import { HttpError } from './errors.ts'

const EMU_PER_PX = 9525
const IMAGE_REL_TYPE =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image'
const DRAWING_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main'
const PICTURE_NS = 'http://schemas.openxmlformats.org/drawingml/2006/picture'

/** Mengisi placeholder DOCX dengan data surat. */
export function renderDocx(template: Uint8Array, data: Record<string, unknown>): Uint8Array {
  const zip = new PizZip(template)
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: () => '',
  })
  doc.render(data)
  return doc.getZip().generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array
}

/** Membaca dimensi PNG dari header IHDR. */
export function getPngSize(bytes: Uint8Array): { width: number; height: number } {
  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const signature = [137, 80, 78, 71, 13, 10, 26, 10]
    for (let index = 0; index < 8; index += 1) {
      if (view.getUint8(index) !== signature[index]) return { width: 600, height: 240 }
    }
    return { width: view.getUint32(16), height: view.getUint32(20) }
  } catch {
    return { width: 600, height: 240 }
  }
}

export function isPng(bytes: Uint8Array): boolean {
  const signature = [137, 80, 78, 71, 13, 10, 26, 10]
  if (bytes.length < 8) return false
  return signature.every((value, index) => bytes[index] === value)
}

function nextRelId(relsXml: string): string {
  let max = 0
  for (const match of relsXml.matchAll(/Id="rId(\d+)"/g)) {
    max = Math.max(max, Number(match[1]))
  }
  return `rId${max + 1}`
}

function buildSignatureParagraph(rId: string, widthPx: number, heightPx: number): string {
  const cx = Math.round(widthPx * EMU_PER_PX)
  const cy = Math.round(heightPx * EMU_PER_PX)
  const docPrId = Math.floor(100000 + Math.random() * 800000)
  return (
    '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr>' +
    '<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0">' +
    `<wp:extent cx="${cx}" cy="${cy}"/><wp:effectExtent l="0" t="0" r="0" b="0"/>` +
    `<wp:docPr id="${docPrId}" name="Tanda Tangan Perbekel"/>` +
    `<wp:cNvGraphicFramePr><a:graphicFrameLocks xmlns:a="${DRAWING_NS}" noChangeAspect="1"/></wp:cNvGraphicFramePr>` +
    `<a:graphic xmlns:a="${DRAWING_NS}"><a:graphicData uri="${PICTURE_NS}">` +
    `<pic:pic xmlns:pic="${PICTURE_NS}"><pic:nvPicPr><pic:cNvPr id="${docPrId}" name="tanda-tangan.png"/><pic:cNvPicPr/></pic:nvPicPr>` +
    `<pic:blipFill><a:blip r:embed="${rId}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill>` +
    `<pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm>` +
    '<a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic>' +
    '</a:graphicData></a:graphic></wp:inline></w:drawing></w:r></w:p>'
  )
}

/**
 * Menempelkan tanda tangan PNG pada marker [[TTD]], atau menggantinya dengan
 * ruang kosong bila tidak ada tanda tangan. Versi tanpa tanda tangan tidak
 * pernah ditimpa oleh versi bertanda tangan.
 */
export function applySignatureToDocx(
  docxInput: Uint8Array,
  signaturePng: Uint8Array | null,
): Uint8Array {
  const zip = new PizZip(docxInput)
  const docFile = zip.file('word/document.xml')
  if (!docFile) {
    throw new HttpError('DOCX tidak valid: word/document.xml tidak ditemukan.', 500)
  }

  let xml = docFile.asText()
  const markerIndex = xml.indexOf(SIGNATURE_MARKER)
  if (markerIndex === -1) {
    if (!signaturePng) return docxInput
    throw new HttpError(
      'Template tidak memiliki marker tanda tangan [[TTD]]. Perbarui template terlebih dahulu.',
      500,
    )
  }

  const startCandidates = [
    xml.lastIndexOf('<w:p ', markerIndex),
    xml.lastIndexOf('<w:p>', markerIndex),
  ].filter((value) => value >= 0)
  const start = Math.max(...startCandidates)
  const end = xml.indexOf('</w:p>', markerIndex)
  if (start < 0 || end === -1) {
    throw new HttpError('Struktur marker tanda tangan tidak valid.', 500)
  }

  if (!signaturePng) {
    xml = xml.slice(0, start) + EMPTY_SIGNATURE_SPACE + xml.slice(end + '</w:p>'.length)
    zip.file('word/document.xml', xml)
    return zip.generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array
  }

  const png = signaturePng
  const { width, height } = getPngSize(png)
  const scale = Math.min(160 / width, 56 / height)
  const drawWidth = Math.max(20, Math.round(width * scale))
  const drawHeight = Math.max(20, Math.round(height * scale))

  const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 12)
  const mediaName = `signature-${suffix}.png`
  const mediaPath = `word/media/${mediaName}`
  zip.file(mediaPath, png)

  const relsPath = 'word/_rels/document.xml.rels'
  const relsFile = zip.file(relsPath)
  if (!relsFile) {
    throw new HttpError('DOCX tidak valid: rels dokumen tidak ditemukan.', 500)
  }
  const relsXml = relsFile.asText()
  const rId = nextRelId(relsXml)
  const relEntry = `<Relationship Id="${rId}" Type="${IMAGE_REL_TYPE}" Target="media/${mediaName}"/>`
  zip.file(relsPath, relsXml.replace('</Relationships>', `${relEntry}</Relationships>`))

  const contentTypes = zip.file('[Content_Types].xml')
  if (contentTypes) {
    let content = contentTypes.asText()
    if (!/Extension="png"/i.test(content)) {
      content = content.replace(
        /(<Types[^>]*>)/,
        '$1<Default Extension="png" ContentType="image/png"/>',
      )
      zip.file('[Content_Types].xml', content)
    }
  }

  const paragraph = buildSignatureParagraph(rId, drawWidth, drawHeight)
  xml = xml.slice(0, start) + paragraph + xml.slice(end + '</w:p>'.length)
  zip.file('word/document.xml', xml)
  return zip.generate({ type: 'uint8array', compression: 'DEFLATE' }) as Uint8Array
}

export function renderLetterDocument(
  template: Uint8Array,
  data: Record<string, unknown>,
  signaturePng: Uint8Array | null = null,
): Uint8Array {
  const filled = renderDocx(template, data)
  return applySignatureToDocx(filled, signaturePng)
}

/** Mengambil teks dari fragmen XML Word. */
export function textOf(xml: string): string {
  return [...xml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)]
    .map((match) => match[1])
    .join('')
}

export function normalizePlaceholderText(xml: string): string {
  return xml
    .replace(/\$\{([^{}]+)\}/g, (_, tag: string) => `{${tag.trim()}}`)
    .replace(/\{\s+([a-zA-Z0-9_]+)\s*\}/g, '{$1}')
    .replace(/\{nama_pegawai\)/g, '{nama_pegawai}')
    .replace(/\{nama_pegawai\]/g, '{nama_pegawai}')
    .replace(/\{tempat_kegiatan_/g, '{tempat_kegiatan}')
    .replace(/\{tempat_kegiatan\)/g, '{tempat_kegiatan}')
    .replace(/\{nip_pegawai_/g, '{nip_pegawai}')
    .replace(/\{nip_pegawai\)/g, '{nip_pegawai}')
}

export interface TemplateAnalysis {
  tags: string[]
  missing: string[]
  valid: boolean
  hasSignatureMarker: boolean
  hasHeader: boolean
}

export function analyzeTemplateBytes(
  input: Uint8Array,
  letterType: LetterCode,
): TemplateAnalysis {
  const zip = new PizZip(input)
  const docFile = zip.file('word/document.xml')
  if (!docFile) {
    throw new HttpError('Berkas DOCX tidak valid.', 400)
  }

  const xml = normalizePlaceholderText(docFile.asText())
  const plainText = textOf(xml)
  const tags = new Set<string>()

  for (const match of plainText.matchAll(/\{([#/]?)([a-zA-Z0-9_]+)\}/g)) {
    if (!match[1]) tags.add(match[2])
  }

  const required = REQUIRED_PLACEHOLDERS[letterType]
  const missing = required.filter((tag) => !tags.has(tag))
  const hasSignatureMarker = plainText.includes(SIGNATURE_MARKER)

  return {
    tags: [...tags].sort(),
    missing,
    valid: missing.length === 0 && hasSignatureMarker,
    hasSignatureMarker,
    hasHeader: Boolean(zip.file('word/header1.xml')),
  }
}

export function assertTemplateValid(input: Uint8Array, letterType: LetterCode): TemplateAnalysis {
  const result = analyzeTemplateBytes(input, letterType)
  if (!result.valid) {
    const names = result.missing.map((tag) => PLACEHOLDER_LABELS[tag] || tag).join(', ')
    const markerNote = result.hasSignatureMarker
      ? ''
      : ' Marker tanda tangan [[TTD]] juga belum ada di ruang tanda tangan.'
    throw new HttpError(
      `Template ${letterType.toUpperCase()} belum lengkap. Placeholder yang belum ada: ${
        names || '-'
      }.${markerNote} Gunakan menu "Pisahkan Template" untuk memproses file asli dua halaman.`,
      400,
    )
  }
  return result
}
