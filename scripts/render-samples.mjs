/**
 * Render contoh DOCX dari template aktif untuk pemeriksaan visual.
 *
 * Pemakaian:
 *   node scripts/render-samples.mjs
 *   node scripts/render-samples.mjs --signature tmp/ttd.png
 *
 * Hasil ditulis ke tmp/ (gitignored). Tanpa --signature, hanya versi draf
 * (tanpa tanda tangan) yang dibuat.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { renderLetterDocument } from '../src/utils/docxRenderer.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const outDir = path.join(root, 'tmp')
await mkdir(outDir, { recursive: true })

const args = process.argv.slice(2)
const signatureIndex = args.indexOf('--signature')
const signaturePath = signatureIndex >= 0 ? args[signatureIndex + 1] : null

let signature = null
if (signaturePath) {
  signature = new Uint8Array(await readFile(path.resolve(root, signaturePath)))
  console.log('Tanda tangan:', signaturePath, `(${signature.length} byte)`)
}

const base = {
  nomor_surat: 'Nomor : 800/            /X/2026',
  nama_pegawai: 'I KOMANG KRISNA ADI KUSUMA, S.Kom.',
  jabatan: 'Staf Administrasi Umum',
  tanggal_surat: '2 Desember 2026',
  keperluan: 'Koordinasi penyusunan laporan administrasi desa',
  nip_pegawai: '19850101 201001 1 001',
}

const samples = {
  spt: {
    ...base,
    acara_kegiatan: 'Rapat Koordinasi Administrasi Desa',
    tempat_kegiatan: 'Kantor Camat Pekutatan',
    hari_tanggal_kegiatan: 'Rabu, 2 Desember 2026',
    jam_kegiatan: '09.00 – 12.00 WITA',
    nopol_kendaraan: 'DK 1234 AB',
  },
  izin: {
    ...base,
    jam_keluar: '08.00',
    jam_datang: '12.00',
  },
}

for (const [name, data] of Object.entries(samples)) {
  const template = await readFile(path.join(root, 'public', 'templates', `${name}.docx`))
  const unsigned = renderLetterDocument(template, data, null)
  await writeFile(path.join(outDir, `sample-${name}.docx`), unsigned)
  console.log(`Draf ${name}: tmp/sample-${name}.docx (${unsigned.length} byte)`)

  if (signature) {
    const signed = renderLetterDocument(template, data, signature)
    await writeFile(path.join(outDir, `sample-${name}-signed.docx`), signed)
    console.log(`Signed ${name}: tmp/sample-${name}-signed.docx (${signed.length} byte)`)
  }
}

console.log('\nBuka file di Word/LibreOffice untuk memeriksa kop, tabel, dan posisi tanda tangan.')
