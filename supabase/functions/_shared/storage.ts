import { HttpError } from './errors.ts'
import { adminClient } from './supabase.ts'

export type Bucket = 'templates' | 'signatures' | 'letters'

export async function uploadObject(
  bucket: Bucket,
  path: string,
  bytes: Uint8Array,
  contentType: string,
): Promise<void> {
  const body = new Blob([bytes], { type: contentType })
  const { error } = await adminClient()
    .storage.from(bucket)
    .upload(path, body, { contentType, upsert: false })

  if (error) {
    throw new HttpError(`Gagal menyimpan berkas: ${error.message}`, 500)
  }
}

export async function downloadObject(bucket: Bucket, path: string): Promise<Uint8Array> {
  const { data, error } = await adminClient().storage.from(bucket).download(path)
  if (error || !data) {
    throw new HttpError(`Berkas tidak ditemukan: ${error?.message || path}`, 404)
  }
  return new Uint8Array(await data.arrayBuffer())
}

export async function removeObject(bucket: Bucket, path: string): Promise<void> {
  try {
    await adminClient().storage.from(bucket).remove([path])
  } catch {
    // Pembersihan bersifat best-effort; jangan menutupi galat utama.
  }
}

export async function createSignedUrl(
  bucket: Bucket,
  path: string,
  expiresIn = 300,
): Promise<string> {
  const { data, error } = await adminClient().storage.from(bucket).createSignedUrl(path, expiresIn)
  if (error || !data?.signedUrl) {
    throw new HttpError('Gagal membuat tautan unduhan.', 500)
  }
  return data.signedUrl
}

export function documentFilename(input: {
  letterType?: string | null
  employeeName?: string | null
  letterDate?: string | null
  signed?: boolean
  kind?: string
}): string {
  const code = input.letterType === 'izin' ? 'Izin-Keluar' : 'SPT'
  const name = (input.employeeName || 'Pegawai')
    .toString()
    .normalize('NFKD')
    .replace(/[^\w\s.-]/g, '')
    .trim()
    .replace(/\s+/g, '-')
    .slice(0, 80)
  const signed = input.signed ? '-TTD' : ''
  const extension = input.kind === 'pdf' ? 'pdf' : 'docx'
  return `${code}-${name}-${input.letterDate || ''}${signed}.${extension}`
}
