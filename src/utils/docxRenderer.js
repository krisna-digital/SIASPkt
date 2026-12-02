import PizZip from 'pizzip'
import Docxtemplater from 'docxtemplater'
import {
  EMPTY_SIGNATURE_SPACE,
  SIGNATURE_MARKER,
} from './templateSplitter.js'

const EMU_PER_PX = 9525
const IMAGE_REL_TYPE =
  'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image'
const DRAWING_NS = 'http://schemas.openxmlformats.org/drawingml/2006/main'
const PICTURE_NS = 'http://schemas.openxmlformats.org/drawingml/2006/picture'

/** Mengisi placeholder DOCX dengan data surat. */
export function renderDocx(templateInput, data) {
  const zip = new PizZip(templateInput)
  const doc = new Docxtemplater(zip, {
    paragraphLoop: true,
    linebreaks: true,
    nullGetter: () => '',
  })
  doc.render(data)
  return doc.getZip().generate({ type: 'uint8array', compression: 'DEFLATE' })
}

/** Membaca dimensi PNG dari header IHDR. */
export function getPngSize(bytes) {
  try {
    const view = new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength)
    const signature = [137, 80, 78, 71, 13, 10, 26, 10]
    for (let i = 0; i < 8; i += 1) {
      if (view.getUint8(i) !== signature[i]) return { width: 600, height: 240 }
    }
    return { width: view.getUint32(16), height: view.getUint32(20) }
  } catch {
    return { width: 600, height: 240 }
  }
}

function nextRelId(relsXml) {
  let max = 0
  for (const m of relsXml.matchAll(/Id="rId(\d+)"/g)) {
    max = Math.max(max, Number(m[1]))
  }
  return `rId${max + 1}`
}

function buildSignatureParagraph(rId, widthPx, heightPx) {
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
 * Menempelkan (atau mengosongkan) tanda tangan pada DOCX.
 * Marker [[TTD]] berada di dalam text box tanda tangan asli.
 *
 * @param {Uint8Array} docxInput
 * @param {Uint8Array|null} signaturePng
 * @returns {Uint8Array}
 */
export function applySignatureToDocx(docxInput, signaturePng) {
  const zip = new PizZip(docxInput)
  const docFile = zip.file('word/document.xml')
  if (!docFile) throw new Error('DOCX tidak valid: word/document.xml tidak ditemukan.')
  let xml = docFile.asText()
  const markerIndex = xml.indexOf(SIGNATURE_MARKER)
  if (markerIndex === -1) {
    if (!signaturePng) return docxInput
    throw new Error('Template tidak memiliki marker tanda tangan [[TTD]]. Perbarui template terlebih dahulu.')
  }

  const startCandidates = [
    xml.lastIndexOf('<w:p ', markerIndex),
    xml.lastIndexOf('<w:p>', markerIndex),
  ].filter((n) => n >= 0)
  const start = Math.max(...startCandidates)
  const end = xml.indexOf('</w:p>', markerIndex)
  if (start < 0 || end === -1) throw new Error('Struktur marker tanda tangan tidak valid.')

  if (!signaturePng) {
    xml = xml.slice(0, start) + EMPTY_SIGNATURE_SPACE + xml.slice(end + '</w:p>'.length)
    zip.file('word/document.xml', xml)
    return zip.generate({ type: 'uint8array', compression: 'DEFLATE' })
  }

  const png = signaturePng instanceof Uint8Array ? signaturePng : new Uint8Array(signaturePng)
  const { width, height } = getPngSize(png)
  const scale = Math.min(160 / width, 56 / height)
  const drawWidth = Math.max(20, Math.round(width * scale))
  const drawHeight = Math.max(20, Math.round(height * scale))

  const suffix = `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`
  const mediaName = `signature-${suffix}.png`
  const mediaPath = `word/media/${mediaName}`
  zip.file(mediaPath, png)

  const relsPath = 'word/_rels/document.xml.rels'
  const relsFile = zip.file(relsPath)
  if (!relsFile) throw new Error('DOCX tidak valid: rels dokumen tidak ditemukan.')
  const relsXml = relsFile.asText()
  const rId = nextRelId(relsXml)
  const relEntry = `<Relationship Id="${rId}" Type="${IMAGE_REL_TYPE}" Target="media/${mediaName}"/>`
  zip.file(relsPath, relsXml.replace('</Relationships>', `${relEntry}</Relationships>`))

  const contentTypes = zip.file('[Content_Types].xml')
  if (contentTypes) {
    let ct = contentTypes.asText()
    if (!/Extension="png"/i.test(ct)) {
      ct = ct.replace('<Types ', '<Types ').replace(
        /(<Types[^>]*>)/,
        '$1<Default Extension="png" ContentType="image/png"/>',
      )
      zip.file('[Content_Types].xml', ct)
    }
  }

  const paragraph = buildSignatureParagraph(rId, drawWidth, drawHeight)
  xml = xml.slice(0, start) + paragraph + xml.slice(end + '</w:p>'.length)
  zip.file('word/document.xml', xml)
  return zip.generate({ type: 'uint8array', compression: 'DEFLATE' })
}

/** Render lengkap: isi placeholder lalu tempel tanda tangan (opsional). */
export function renderLetterDocument(templateInput, data, signaturePng = null) {
  const filled = renderDocx(templateInput, data)
  return applySignatureToDocx(filled, signaturePng)
}

/** Membaca file menjadi Uint8Array (browser & Node). */
export async function toUint8Array(input) {
  if (input instanceof Uint8Array) return input
  if (input instanceof ArrayBuffer) return new Uint8Array(input)
  if (typeof Blob !== 'undefined' && input instanceof Blob) {
    return new Uint8Array(await input.arrayBuffer())
  }
  if (typeof input === 'string') {
    const res = await fetch(input)
    if (!res.ok) throw new Error('Gagal mengambil file.')
    return new Uint8Array(await res.arrayBuffer())
  }
  throw new Error('Format file tidak didukung.')
}
