/**
 * Memeriksa kesehatan data template pada proyek Supabase:
 *   - bucket privat tersedia
 *   - jenis surat & pengaturan awal ada
 *   - template aktif dapat diunduh dan memuat seluruh placeholder
 *
 * Jalankan: npm run templates:verify
 */

import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'
import { analyzeTemplate } from '../src/utils/templateSplitter.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const url = (process.env.SUPABASE_URL || '').trim()
const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()

if (!url || !serviceKey) {
  console.error(
    '\n[GAGAL] SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di .env.local.\n',
  )
  process.exit(1)
}

const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const problems = []
const notes = []

function check(condition, message) {
  if (!condition) problems.push(message)
  return condition
}

async function verifyBuckets() {
  const { data, error } = await supabase.storage.listBuckets()
  if (error) {
    problems.push(`Tidak dapat membaca bucket: ${error.message}`)
    return
  }
  const map = new Map((data || []).map((bucket) => [bucket.name, bucket]))
  for (const name of ['templates', 'signatures', 'letters']) {
    const bucket = map.get(name)
    if (!check(Boolean(bucket), `Bucket "${name}" tidak ditemukan.`)) continue
    check(!bucket.public, `Bucket "${name}" masih publik; harus privat.`)
  }
  notes.push(`Bucket: ${['templates', 'signatures', 'letters'].join(', ')}`)
}

async function verifyLetterTypes() {
  const { data, error } = await supabase.from('letter_types').select('id, code, name')
  if (error) {
    problems.push(`Tidak dapat membaca letter_types: ${error.message}`)
    return
  }
  const codes = new Set((data || []).map((row) => row.code))
  check(codes.has('spt'), 'Jenis surat "spt" belum ada.')
  check(codes.has('izin'), 'Jenis surat "izin" belum ada.')
}

async function verifySettings() {
  const { data, error } = await supabase.from('settings').select('key')
  if (error) {
    problems.push(`Tidak dapat membaca settings: ${error.message}`)
    return
  }
  const keys = new Set((data || []).map((row) => row.key))
  for (const key of [
    'village_identity',
    'letter_number_pattern',
    'signature_enabled',
    'timezone',
  ]) {
    check(keys.has(key), `Pengaturan "${key}" belum ada.`)
  }
}

async function verifyTemplate(code) {
  const { data: type, error: typeError } = await supabase
    .from('letter_types')
    .select('id, code')
    .eq('code', code)
    .maybeSingle()
  if (typeError || !type) {
    problems.push(`Jenis surat ${code} tidak ditemukan.`)
    return
  }

  const { data: template, error } = await supabase
    .from('letter_templates')
    .select('id, version, docx_path, file_size')
    .eq('letter_type_id', type.id)
    .eq('is_active', true)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (error) {
    problems.push(`Gagal membaca template ${code}: ${error.message}`)
    return
  }
  if (!template) {
    problems.push(`Template aktif ${code.toUpperCase()} belum tersedia.`)
    return
  }

  const { data: blob, error: downloadError } = await supabase.storage
    .from('templates')
    .download(template.docx_path)
  if (downloadError || !blob) {
    problems.push(`Gagal mengunduh template ${code}: ${downloadError?.message || 'kosong'}`)
    return
  }

  const bytes = new Uint8Array(await blob.arrayBuffer())
  let analysis
  try {
    analysis = analyzeTemplate(bytes, code)
  } catch (parseError) {
    problems.push(`Template ${code} tidak dapat dibaca: ${parseError.message}`)
    return
  }

  check(
    analysis.valid,
    `Template ${code.toUpperCase()} belum lengkap. Hilang: ${analysis.missing.join(', ') || '-'}${
      analysis.hasSignatureMarker ? '' : '; marker [[TTD]] tidak ada'
    }.`,
  )
  check(analysis.hasHeader, `Template ${code.toUpperCase()} tidak memiliki header kop surat.`)

  notes.push(
    `Template ${code.toUpperCase()} v${template.version}: ${analysis.tags.length} placeholder, ` +
      `header ${analysis.hasHeader ? 'OK' : 'TIDAK ADA'}, marker TTD ${
        analysis.hasSignatureMarker ? 'OK' : 'TIDAK ADA'
      }`,
  )
}

async function main() {
  console.log('\nSIAS Desa Pekutatan — verifikasi template')
  console.log(`Proyek: ${url}\n`)

  await verifyBuckets()
  await verifyLetterTypes()
  await verifySettings()
  await verifyTemplate('spt')
  await verifyTemplate('izin')

  for (const note of notes) console.log(`• ${note}`)

  if (problems.length) {
    console.error('\nMasalah yang ditemukan:')
    for (const problem of problems) console.error(`  ✗ ${problem}`)
    console.error(
      '\nPerbaiki masalah di atas lalu jalankan `npm run seed` atau unggah template melalui aplikasi.\n',
    )
    process.exit(1)
  }

  console.log('\n✓ Semua pemeriksaan lolos.\n')
}

main().catch((error) => {
  console.error(`\n[GAGAL] ${error?.message || error}\n`)
  process.exit(1)
})
