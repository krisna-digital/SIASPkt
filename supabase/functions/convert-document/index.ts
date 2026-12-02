import { fail, json, optionsResponse, readJson } from '../_shared/http.ts'
import { HttpError } from '../_shared/errors.ts'
import { requireUser } from '../_shared/auth.ts'
import { logActivity } from '../_shared/activity.ts'
import { PDF_MIME } from '../_shared/constants.ts'
import { convertToPdf, pdfConverterConfigured } from '../_shared/pdf.ts'
import { createSignedUrl, downloadObject, uploadObject } from '../_shared/storage.ts'
import { adminClient, userClient } from '../_shared/supabase.ts'
import { assertUuid } from '../_shared/validation.ts'

interface ConvertBody {
  versionId?: string
}

Deno.serve(async (req) => {
  const preflight = optionsResponse(req)
  if (preflight) return preflight

  try {
    if (req.method !== 'POST') throw new HttpError('Metode tidak diizinkan.', 405)
    const { profile } = await requireUser(req)

    const body = await readJson<ConvertBody>(req)
    const versionId = assertUuid(body.versionId, 'Versi dokumen')

    const { data: version, error } = await userClient(req)
      .from('letter_versions')
      .select('id, letter_id, version_number, docx_path, pdf_path, pdf_status')
      .eq('id', versionId)
      .maybeSingle()

    if (error) throw new HttpError('Gagal memuat versi dokumen.', 500)
    if (!version) throw new HttpError('Dokumen tidak ditemukan atau bukan milik Anda.', 404)

    if (version.pdf_path && version.pdf_status === 'ready') {
      const url = await createSignedUrl('letters', version.pdf_path, 300)
      return json({ url, expiresIn: 300, status: 'ready' }, 200, req)
    }

    if (!pdfConverterConfigured()) {
      throw new HttpError(
        'Konversi PDF belum dikonfigurasi pada server. Gunakan berkas DOCX atau hubungi administrator.',
        400,
      )
    }
    if (!version.docx_path) {
      throw new HttpError('Berkas DOCX sumber tidak ditemukan.', 404)
    }

    const admin = adminClient()
    const docx = await downloadObject('letters', version.docx_path)

    let pdf: Uint8Array | null = null
    try {
      pdf = await convertToPdf(docx, `surat-${version.letter_id}-v${version.version_number}.docx`)
    } catch (conversionError) {
      const message = conversionError instanceof Error ? conversionError.message : String(conversionError)
      await admin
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

    const { error: updateError } = await admin
      .from('letter_versions')
      .update({ pdf_path: pdfPath, pdf_status: 'ready' })
      .eq('id', versionId)
    if (updateError) {
      throw new HttpError('PDF berhasil dibuat tetapi gagal dicatat.', 500)
    }

    await logActivity({
      actorId: profile.id,
      action: 'letter.pdf_generated',
      entityType: 'letter',
      entityId: version.letter_id,
      metadata: { version_id: versionId },
    })

    const url = await createSignedUrl('letters', pdfPath, 300)
    return json({ url, expiresIn: 300, status: 'ready' }, 200, req)
  } catch (error) {
    return fail(error, req)
  }
})
