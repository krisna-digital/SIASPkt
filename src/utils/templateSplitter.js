import PizZip from 'pizzip'

/**
 * Utilitas pemrosesan template DOCX asli Desa Pekutatan.
 *
 * File sumber berisi DUA surat dalam satu section (bukan page-break eksplisit):
 *   Halaman 1 : SURAT PERINTAH TUGAS
 *   Halaman 2 : SURAT IJIN/DINAS KELUAR KANTOR
 *
 * Modul ini memisahkan keduanya menjadi dua DOCX mandiri tanpa mengubah
 * kop surat, logo (di header), margin, font, tabel, maupun tata letak.
 * Modul berjalan di browser (Vite) dan Node.js (script build).
 */

export const PERBEKEL_NAME = 'I GEDE SILAGUNADA'
export const PAGE2_TITLE = 'SURAT IJIN/DINAS KELUAR KANTOR'
export const PAGE1_TITLE = 'SURAT PERINTAH TUGAS'

export const REQUIRED_PLACEHOLDERS = {
  spt: [
    'nama_pegawai',
    'jabatan',
    'acara_kegiatan',
    'tempat_kegiatan',
    'hari_tanggal_kegiatan',
    'jam_kegiatan',
    'keperluan',
    'nopol_kendaraan',
    'tanggal_surat',
    'nomor_surat',
  ],
  izin: [
    'nama_pegawai',
    'nip_pegawai',
    'keperluan',
    'jam_keluar',
    'jam_datang',
    'tanggal_surat',
    'nomor_surat',
  ],
}

export const PLACEHOLDER_LABELS = {
  nama_pegawai: 'Nama pegawai',
  jabatan: 'Jabatan pegawai',
  acara_kegiatan: 'Acara/kegiatan',
  tempat_kegiatan: 'Tempat kegiatan',
  hari_tanggal_kegiatan: 'Hari/tanggal kegiatan',
  jam_kegiatan: 'Jam kegiatan',
  keperluan: 'Keperluan',
  nopol_kendaraan: 'Nopol kendaraan',
  tanggal_surat: 'Tanggal surat',
  nomor_surat: 'Nomor surat (pola nomor)',
  tanda_tangan: 'Gambar tanda tangan Perbekel',
  nip_pegawai: 'NIP pegawai',
  jam_keluar: 'Jam keluar',
  jam_datang: 'Jam datang',
}

const TOP_LEVEL_TOKEN =
  /<w:(p|tbl|sectPr)(\s[^>]*)?(\/?)>|<\/w:(p|tbl|sectPr)>/g

/** Mengambil teks dari sebuah fragmen XML Word. */
export function textOf(xml) {
  return [...xml.matchAll(/<w:t(?:\s[^>]*)?>([\s\S]*?)<\/w:t>/g)]
    .map((m) => m[1])
    .join('')
}

/** Memecah isi <w:body> menjadi elemen top-level (w:p, w:tbl, w:sectPr). */
export function splitTopLevelElements(bodyXml) {
  const elements = []
  let depth = 0
  let current = null
  TOP_LEVEL_TOKEN.lastIndex = 0
  let match
  while ((match = TOP_LEVEL_TOKEN.exec(bodyXml))) {
    const isClose = Boolean(match[4])
    const name = match[1] || match[4]
    // Catatan: group atribut bersifat greedy sehingga "/" pada tag self-closing
    // ikut tertelan. Deteksi lewat akhir token agar <w:p/> tidak dianggap tag buka.
    const selfClosing = match[0].endsWith('/>')

    if (!isClose) {
      if (depth === 0) {
        current = { name, start: match.index, end: null }
      }
      if (!selfClosing) {
        depth += 1
      } else if (depth === 0) {
        elements.push({
          name,
          start: match.index,
          end: match.index + match[0].length,
          xml: match[0],
        })
        current = null
      }
    } else {
      if (depth > 0) depth -= 1
      if (depth === 0 && current) {
        const end = match.index + match[0].length
        elements.push({
          name: current.name,
          start: current.start,
          end,
          xml: bodyXml.slice(current.start, end),
        })
        current = null
      }
    }
  }
  return elements
}

function getBody(xml) {
  const start = xml.indexOf('<w:body>')
  const end = xml.lastIndexOf('</w:body>')
  if (start === -1 || end === -1) throw new Error('Struktur DOCX tidak valid: <w:body> tidak ditemukan.')
  return { before: xml.slice(0, start + '<w:body>'.length), body: xml.slice(start + 8, end), after: xml.slice(end) }
}

function trimTrailingEmpty(elements) {
  const copy = [...elements]
  while (copy.length) {
    const last = copy[copy.length - 1]
    if (last.name !== 'p') break
    const empty = textOf(last.xml).trim() === ''
    const hasObject = /<w:drawing>|<w:pict>|<w:br|<w:tab\/>/.test(last.xml)
    if (!empty || hasObject) break
    copy.pop()
  }
  return copy
}

/** Memperbaiki placeholder yang rusak / berbeda notasi pada template asli. */
export function normalizePlaceholderText(xml) {
  return xml
    .replace(/\$\{([^{}]+)\}/g, (_, tag) => `{${tag.trim()}}`)
    .replace(/\{\s+([a-zA-Z0-9_]+)\s*\}/g, '{$1}')
    .replace(/\{nama_pegawai\)/g, '{nama_pegawai}')
    .replace(/\{nama_pegawai\]/g, '{nama_pegawai}')
    .replace(/\{tempat_kegiatan_/g, '{tempat_kegiatan}')
    .replace(/\{tempat_kegiatan\)/g, '{tempat_kegiatan}')
    .replace(/\{nip_pegawai_/g, '{nip_pegawai}')
    .replace(/\{nip_pegawai\)/g, '{nip_pegawai}')
}

function replaceNumberParagraph(paragraphXml) {
  const open = paragraphXml.match(/^<w:p(?:\s[^>]*)?>/)?.[0] || '<w:p>'
  const pPr = paragraphXml.match(/<w:pPr>[\s\S]*?<\/w:pPr>/)?.[0] || ''
  const firstRunPr = paragraphXml.match(/<w:r>[\s\S]*?<w:rPr>([\s\S]*?)<\/w:rPr>/)?.[1]
  const rPr = firstRunPr
    ? `<w:rPr>${firstRunPr}</w:rPr>`
    : '<w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/><w:szCs w:val="24"/></w:rPr>'
  return `${open}${pPr}<w:r>${rPr}<w:t xml:space="preserve">{nomor_surat}</w:t></w:r></w:p>`
}

export const SIGNATURE_MARKER = '[[TTD]]'
export const SIGNATURE_MARKER_PARAGRAPH =
  '<w:p><w:pPr><w:jc w:val="center"/><w:spacing w:before="0" w:after="0" w:line="240" w:lineRule="auto"/></w:pPr><w:r><w:rPr><w:sz w:val="2"/><w:szCs w:val="2"/></w:rPr><w:t>' +
  SIGNATURE_MARKER +
  '</w:t></w:r></w:p>'

export const EMPTY_SIGNATURE_SPACE =
  '<w:p><w:pPr><w:jc w:val="center"/></w:pPr></w:p>'.repeat(4)

function findParagraphStart(xml, textIndex) {
  const openTag = xml.lastIndexOf('<w:p ', textIndex)
  const simpleOpen = xml.lastIndexOf('<w:p>', textIndex)
  return Math.max(openTag, simpleOpen)
}

/**
 * Menempatkan marker tanda tangan tepat di ruang kosong antara
 * "Perbekel Desa Pekutatan" dan "I GEDE SILAGUNADA" (di dalam text box asli).
 * Marker akan diganti gambar saat disetujui, atau 4 baris kosong saat belum.
 */
function insertSignatureMarker(elements) {
  if (elements.some((el) => el.xml.includes(SIGNATURE_MARKER))) return elements
  return elements.map((el) => {
    if (el.name !== 'p' || !el.xml.includes(PERBEKEL_NAME)) return el
    const xml = el.xml
    const positionTextIndex = xml.indexOf('Perbekel Desa Pekutatan')
    const nameTextIndex = xml.indexOf(PERBEKEL_NAME, positionTextIndex)
    if (positionTextIndex === -1 || nameTextIndex === -1) return el

    const positionStart = findParagraphStart(xml, positionTextIndex)
    const positionEnd = xml.indexOf('</w:p>', positionTextIndex)
    const nameStart = findParagraphStart(xml, nameTextIndex)
    if (positionStart === -1 || positionEnd === -1 || nameStart === -1 || nameStart <= positionEnd) return el

    const positionEndFull = positionEnd + '</w:p>'.length
    const updated = xml.slice(0, positionEndFull) + SIGNATURE_MARKER_PARAGRAPH + xml.slice(nameStart)
    return { ...el, xml: updated }
  })
}

function preparePart(elements) {
  let part = trimTrailingEmpty(elements)
  part = insertSignatureMarker(part)
  part = part.map((el) => {
    if (el.name !== 'p') return el
    if (textOf(el.xml).includes('Nomor : 800/')) {
      return { ...el, xml: replaceNumberParagraph(el.xml) }
    }
    return el
  })
  return part
}

function buildDocumentXml(zip, bodyXml) {
  const docPath = 'word/document.xml'
  const original = zip.file(docPath).asText()
  const { before, after } = getBody(original)
  zip.file(docPath, before + bodyXml + after)
  return zip.generate({ type: 'uint8array', compression: 'DEFLATE' })
}

/**
 * Memisahkan DOCX dua halaman menjadi { spt, izin } (Uint8Array).
 * @param {ArrayBuffer|Uint8Array|Buffer} input
 */
export function splitTemplateDocx(input) {
  const zip = new PizZip(input)
  const documentFile = zip.file('word/document.xml')
  if (!documentFile) throw new Error('File bukan DOCX Word yang valid (word/document.xml tidak ditemukan).')

  const docXml = normalizePlaceholderText(documentFile.asText())
  const { body } = getBody(docXml)
  const all = splitTopLevelElements(body)
  const sectPr = [...all].reverse().find((el) => el.name === 'sectPr')
  if (!sectPr) throw new Error('Struktur DOCX tidak memiliki sectPr. Tidak dapat mempertahankan kop surat.')

  const content = all.filter((el) => el.name !== 'sectPr')
  const izinIndex = content.findIndex((el) => el.name === 'p' && textOf(el.xml).includes(PAGE2_TITLE))
  if (izinIndex <= 0) {
    throw new Error(
      'Judul "SURAT IJIN/DINAS KELUAR KANTOR" tidak ditemukan. Pastikan file adalah template asli dua halaman.',
    )
  }

  const sptPart = preparePart(content.slice(0, izinIndex))
  const izinPart = preparePart(content.slice(izinIndex))

  const sptBody = [...sptPart.map((el) => el.xml), sectPr.xml].join('')
  const izinBody = [...izinPart.map((el) => el.xml), sectPr.xml].join('')

  const sptZip = new PizZip(input)
  const izinZip = new PizZip(input)

  return {
    spt: buildDocumentXml(sptZip, sptBody),
    izin: buildDocumentXml(izinZip, izinBody),
  }
}

/** Menganalisis placeholder dan struktur sebuah template DOCX. */
export function analyzeTemplate(input, letterType) {
  const zip = new PizZip(input)
  const docFile = zip.file('word/document.xml')
  if (!docFile) throw new Error('File DOCX tidak valid.')
  const xml = normalizePlaceholderText(docFile.asText())
  // Gunakan teks gabungan: sebagian tag pada template asli terpecah antar-run
  // (mis. "{" dan "tanggal_surat}" berada di dua <w:t> berbeda).
  const plainText = textOf(xml)
  const tags = new Set()
  for (const m of plainText.matchAll(/\{([#/]?)([a-zA-Z0-9_]+)\}/g)) {
    if (!m[1]) tags.add(m[2])
  }
  const required = REQUIRED_PLACEHOLDERS[letterType] || []
  const missing = required.filter((tag) => !tags.has(tag))
  const hasSignatureMarker = plainText.includes(SIGNATURE_MARKER)
  return {
    tags: [...tags].sort(),
    missing,
    valid: missing.length === 0 && hasSignatureMarker,
    hasHeader: Boolean(zip.file('word/header1.xml')),
    hasNumberLine: xml.includes('{nomor_surat}') || xml.includes('Nomor : 800/'),
    hasSignatureMarker,
    title: letterType === 'spt' ? PAGE1_TITLE : PAGE2_TITLE,
  }
}

/** Memvalidasi template yang akan diunggah, dengan pesan kesalahan yang ramah. */
export function assertTemplateValid(input, letterType) {
  const result = analyzeTemplate(input, letterType)
  if (!result.valid) {
    const names = result.missing.map((tag) => PLACEHOLDER_LABELS[tag] || tag).join(', ')
    const markerNote = result.hasSignatureMarker
      ? ''
      : ' Marker tanda tangan [[TTD]] juga belum ada di ruang tanda tangan.'
    throw new Error(
      `Template ${letterType.toUpperCase()} belum lengkap. Placeholder yang belum ada: ${names || '-'}.${markerNote} ` +
        'Gunakan menu "Pisahkan Template" untuk memproses file asli dua halaman secara otomatis.',
    )
  }
  return result
}

