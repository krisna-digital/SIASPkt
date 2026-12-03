import { fail, json, optionsResponse, readJson } from '../_shared/http.ts'
import { HttpError } from '../_shared/errors.ts'
import { requireUser } from '../_shared/auth.ts'
import { createSignedUrl, downloadObject, uploadObject } from '../_shared/storage.ts'
import { userClient, adminClient } from '../_shared/supabase.ts'
import { assertUuid } from '../_shared/validation.ts'
import { PDF_MIME } from '../_shared/constants.ts'
import { convertToPdf, pdfConverterConfigured } from '../_shared/pdf.ts'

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
      .select('id, letter_id, version_number, docx_path, pdf_path, pdf_status')
      .eq('id', versionId)
      .maybeSingle()

    if (error) throw new HttpError('Gagal memuat versi dokumen.', 500)
    if (!version) throw new HttpError('Dokumen tidak ditemukan atau bukan milik Anda.', 404)

    let path = kind === 'pdf' ? version.pdf_path : version.docx_path

    if (kind === 'pdf' && (!path || version.pdf_status !== 'ready')) {
      if (!pdfConverterConfigured()) {
        throw new HttpError(
          'Konversi PDF belum dikonfigurasi pada server. Gunakan berkas DOCX atau hubungi administrator.',
          400,
        )
      }
      if (!version.docx_path) {
        throw new HttpError('Berkas DOCX sumber tidak ditemukan.', 404)
      }

      const docx = await downloadObject('letters', version.docx_path)
      let pdf: Uint8Array | null = null
      try {
        pdf = await convertToPdf(docx, `surat-${version.letter_id}-v${version.version_number}.docx`)
      } catch (conversionError) {
        const message = conversionError instanceof Error ? conversionError.message : String(conversionError)
        await adminClient()
          .from('letter_versions')
          .update({ pdf_status: 'failed' })
          .eq('id', versionId)
        throw new HttpError(`Konversi PDF gagal: ${message}`, 502)
      }

      if (!pdf) {
        throw new HttpError('Konverter PDF tidak menghasilkan berkas.', 502)
      }

      const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 8)
      const pdfPath = `${version.letter_id}/v${version.version_number}-${suffix}.pdf`
      await uploadObject('letters', pdfPath, pdf, PDF_MIME)

      const { error: updateError } = await adminClient()
        .from('letter_versions')
        .update({ pdf_path: pdfPath, pdf_status: 'ready' })
        .eq('id', versionId)
      if (updateError) {
        throw new HttpError('PDF berhasil dibuat tetapi gagal dicatat.', 500)
      }
      path = pdfPath
    }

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
