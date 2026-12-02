import { fail, json, optionsResponse, readJson } from '../_shared/http.ts'
import { HttpError } from '../_shared/errors.ts'
import { requireUser } from '../_shared/auth.ts'
import { createSignedUrl } from '../_shared/storage.ts'
import { userClient } from '../_shared/supabase.ts'
import { assertUuid } from '../_shared/validation.ts'

interface DocumentBody {
  versionId?: string
  kind?: string
}

Deno.serve(async (req) => {
  const preflight = optionsResponse(req)
  if (preflight) return preflight

  try {
    if (req.method !== 'POST') throw new HttpError('Metode tidak diizinkan.', 405)
    await requireUser(req)

    const body = await readJson<DocumentBody>(req)
    const versionId = assertUuid(body.versionId, 'Versi dokumen')
    const kind = body.kind === 'pdf' ? 'pdf' : 'docx'

    // RLS memastikan pengguna hanya dapat membaca versi surat miliknya
    // (atau seluruh surat bila Perbekel).
    const { data: version, error } = await userClient(req)
      .from('letter_versions')
      .select('id, docx_path, pdf_path, pdf_status')
      .eq('id', versionId)
      .maybeSingle()

    if (error) throw new HttpError('Gagal memuat versi dokumen.', 500)
    if (!version) throw new HttpError('Dokumen tidak ditemukan atau bukan milik Anda.', 404)

    const path = kind === 'pdf' ? version.pdf_path : version.docx_path
    if (!path) {
      throw new HttpError(
        kind === 'pdf'
          ? 'Dokumen PDF belum tersedia. Gunakan berkas DOCX.'
          : 'Dokumen DOCX belum tersedia.',
        404,
      )
    }

    const expiresIn = 300
    const url = await createSignedUrl('letters', path, expiresIn)
    return json({ url, expiresIn, kind }, 200, req)
  } catch (error) {
    return fail(error, req)
  }
})
