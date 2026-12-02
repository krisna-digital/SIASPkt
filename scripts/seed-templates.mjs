/**
 * Menyiapkan data awal Supabase:
 *   - jenis surat (SPT & Izin)
 *   - pengaturan default (tanpa menimpa perubahan Perbekel)
 *   - template DOCX aktif dari public/templates
 *
 * Jalankan: npm run seed
 * Membutuhkan SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.local.
 * Script ini TIDAK membuat akun atau password apa pun.
 */

import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { createClient } from '@supabase/supabase-js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const DOCX_MIME =
  'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

const url = (process.env.SUPABASE_URL || '').trim()
const serviceKey = (process.env.SUPABASE_SERVICE_ROLE_KEY || '').trim()

if (!url || !serviceKey) {
  console.error(
    '\n[GAGAL] SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diisi di .env.local.\n' +
      'Jangan pernah memakai service role key di frontend atau commit ke repositori.\n',
  )
  process.exit(1)
}

const force = process.argv.includes('--force')
const supabase = createClient(url, serviceKey, {
  auth: { persistSession: false, autoRefreshToken: false },
})

const LETTER_TYPES = [
  {
    id: '00000000-0000-4000-8000-000000000001',
    code: 'spt',
    name: 'Surat Perintah Tugas',
    description: 'Penugasan pegawai untuk melaksanakan kegiatan di luar kantor.',
  },
  {
    id: '00000000-0000-4000-8000-000000000002',
    code: 'izin',
    name: 'Surat Ijin/Dinas Keluar Kantor',
    description: 'Izin meninggalkan kantor pada jam kerja untuk keperluan dinas.',
  },
]

const DEFAULT_SETTINGS = [
  {
    key: 'village_identity',
    value: {
      government: 'Pemerintah Kabupaten Jembrana',
      district: 'Kecamatan Pekutatan',
      village: 'Desa Pekutatan',
      address: 'Jln. Denpasar – Gilimanuk, Km 70, Kode Desa, 5101032004',
      perbekel_name: 'I GEDE SILAGUNADA',
      postal_code: '5101032004',
    },
  },
  { key: 'letter_number_pattern', value: 'Nomor : 800/            /X/{tahun}' },
  { key: 'signature_enabled', value: true },
  { key: 'timezone', value: 'Asia/Makassar' },
]

function fail(message) {
  console.error(`\n[GAGAL] ${message}\n`)
  process.exit(1)
}

async function ensureLetterTypes() {
  const { error } = await supabase.from('letter_types').upsert(LETTER_TYPES, {
    onConflict: 'id',
  })
  if (error) fail(`Gagal menyiapkan jenis surat: ${error.message}`)
  console.log('✓ Jenis surat SPT dan Izin siap.')
}

async function ensureSettings() {
  const rows = DEFAULT_SETTINGS.map((row) => ({
    ...row,
    updated_at: new Date().toISOString(),
  }))
  const { error } = await supabase.from('settings').upsert(rows, {
    onConflict: 'key',
    ignoreDuplicates: true,
  })
  if (error) fail(`Gagal menyiapkan pengaturan: ${error.message}`)
  console.log('✓ Pengaturan default siap (nilai yang sudah diubah tidak ditimpa).')
}


async function ensureBuckets() {
  console.log('\nMemeriksa koneksi Supabase Storage...')
  console.log(`Project URL: ${url}`)

  let data
  let error

  try {
    const response = await supabase.storage.listBuckets()
    data = response.data
    error = response.error
  } catch (err) {
    fail(
      `Tidak dapat menghubungi Supabase Storage API: ${
        err?.message || String(err)
      }`
    )
  }

  // Periksa error dari Storage API
  if (error) {
    fail(
      `Gagal membaca daftar bucket Storage.\n` +
      `Detail: ${error.message}\n` +
      `Periksa SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY di .env.local.`
    )
  }

  // Pastikan respons API valid
  if (!Array.isArray(data)) {
    fail(
      'Respons Supabase Storage tidak valid. ' +
      'Daftar bucket tidak dikembalikan dalam format array.'
    )
  }

  // Tampilkan daftar bucket untuk keperluan diagnostik
  console.log('\nBucket yang terdeteksi:')
  if (data.length === 0) {
    console.log('  (Tidak ada bucket yang dikembalikan oleh Storage API)')
  } else {
    for (const bucket of data) {
      console.log(
        `  - ${bucket.name} | ID: ${bucket.id} | ` +
        `Akses: ${bucket.public ? 'PUBLIC' : 'PRIVATE'}`
      )
    }
  }

  // Gunakan ID sebagai identitas utama bucket
  const existing = new Map(
    data.map((bucket) => [bucket.id, bucket])
  )

  const requiredBuckets = [
    'templates',
    'signatures',
    'letters',
  ]

  const missingBuckets = []
  const publicBuckets = []

  for (const name of requiredBuckets) {
    const bucket = existing.get(name)

    if (!bucket) {
      missingBuckets.push(name)
      continue
    }

    if (bucket.public === true) {
      publicBuckets.push(name)
    }
  }

  // Laporkan seluruh bucket yang tidak ditemukan sekaligus
  if (missingBuckets.length > 0) {
    fail(
      `Bucket berikut tidak ditemukan melalui Storage API: ` +
      `${missingBuckets.join(', ')}.\n\n` +
      `Catatan: Pastikan SUPABASE_URL mengarah ke proyek ` +
      `yang sama dengan database tempat bucket dibuat.\n` +
      `Periksa juga apakah SUPABASE_SERVICE_ROLE_KEY merupakan ` +
      `secret/service-role key yang benar.`
    )
  }

  // Bucket wajib bersifat privat
  if (publicBuckets.length > 0) {
    fail(
      `Bucket berikut terdeteksi sebagai PUBLIC: ` +
      `${publicBuckets.join(', ')}.\n` +
      `Seluruh bucket SIAS wajib menggunakan akses PRIVATE.`
    )
  }

  console.log(
    '\n✓ Ketiga bucket privat berhasil diverifikasi melalui Storage API.'
  )
  console.log('✓ templates')
  console.log('✓ signatures')
  console.log('✓ letters\n')
}


async function seedTemplate(code) {
  const type = LETTER_TYPES.find((item) => item.code === code)
  if (!type) return

  const { data: active, error: activeError } = await supabase
    .from('letter_templates')
    .select('id, version, name')
    .eq('letter_type_id', type.id)
    .eq('is_active', true)
    .maybeSingle()

  if (activeError) fail(`Gagal memeriksa template aktif ${code}: ${activeError.message}`)
  if (active && !force) {
    console.log(`• Template ${code.toUpperCase()} sudah aktif (v${active.version}); dilewati.`)
    return
  }

  const filePath = path.join(root, 'public', 'templates', `${code}.docx`)
  let bytes
  try {
    bytes = await readFile(filePath)
  } catch {
    fail(`Berkas template tidak ditemukan: ${path.relative(root, filePath)}`)
  }

  const { data: latest, error: latestError } = await supabase
    .from('letter_templates')
    .select('version')
    .eq('letter_type_id', type.id)
    .order('version', { ascending: false })
    .limit(1)
    .maybeSingle()

  if (latestError) fail(`Gagal membaca versi template ${code}: ${latestError.message}`)

  const version = (latest?.version || 0) + 1
  const objectPath = `${code}/v${version}-seed-${Date.now()}.docx`

  const { error: uploadError } = await supabase.storage
    .from('templates')
    .upload(objectPath, bytes, { contentType: DOCX_MIME, upsert: false })
  if (uploadError) fail(`Gagal mengunggah template ${code}: ${uploadError.message}`)

  const { data: inserted, error: insertError } = await supabase
    .from('letter_templates')
    .insert({
      letter_type_id: type.id,
      name: `Template ${code === 'izin' ? 'Izin Keluar' : 'SPT'}`,
      version,
      docx_path: objectPath,
      file_size: bytes.length,
      is_active: false,
    })
    .select('id')
    .single()

  if (insertError || !inserted) {
    await supabase.storage.from('templates').remove([objectPath])
    fail(`Gagal menyimpan template ${code}: ${insertError?.message || 'tidak diketahui'}`)
  }

  const { error: activateError } = await supabase.rpc('activate_template_atomic', {
    p_id: inserted.id,
  })
  if (activateError) {
    await supabase.from('letter_templates').delete().eq('id', inserted.id)
    await supabase.storage.from('templates').remove([objectPath])
    fail(`Gagal mengaktifkan template ${code}: ${activateError.message}`)
  }

  console.log(`✓ Template ${code.toUpperCase()} v${version} diunggah dan diaktifkan.`)
}

async function main() {
  console.log(`\nSIAS Desa Pekutatan — seed data awal`)
  console.log(`Proyek: ${url}`)
  console.log(`Mode  : ${force ? 'paksa unggah ulang template' : 'aman (lewati template aktif)'}\n`)

  await ensureBuckets()
  await ensureLetterTypes()
  await ensureSettings()
  await seedTemplate('spt')
  await seedTemplate('izin')

  console.log('\nSelesai. Akun Perbekel dibuat melalui halaman /setup dengan BOOTSTRAP_TOKEN.\n')
}

main().catch((error) => {
  fail(error?.message || String(error))
})
