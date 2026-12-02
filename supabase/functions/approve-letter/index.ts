import { fail, json, optionsResponse, readJson } from '../_shared/http.ts'
import { HttpError } from '../_shared/errors.ts'
import { requirePerbekel } from '../_shared/auth.ts'
import { DOCX_MIME, PENDING_STATUSES } from '../_shared/constants.ts'
import {
  renderLetterBytes,
  tryGeneratePdf,
  updateVersionPdf,
} from '../_shared/documents.ts'
import { loadSettings } from '../_shared/settings.ts'
import { downloadObject, removeObject, uploadObject } from '../_shared/storage.ts'
import { adminClient } from '../_shared/supabase.ts'
import { assertUuid, cleanText } from '../_shared/validation.ts'

interface ApproveBody {
  letterId?: string
  note?: string
}

Deno.serve(async (req) => {
  const preflight = optionsResponse(req)
  if (preflight) return preflight

  try {
    if (req.method !== 'POST') throw new HttpError('Metode tidak diizinkan.', 405)
    const { profile } = await requirePerbekel(req)

    const body = await readJson<ApproveBody>(req)
    const letterId = assertUuid(body.letterId, 'ID surat')
    const note = cleanText(body.note, { label: 'Catatan', max: 500 })

    const settings = await loadSettings()
    if (!settings.signature_enabled) {
      throw new HttpError(
        'Tanda tangan Perbekel dinonaktifkan. Aktifkan terlebih dahulu sebelum menyetujui surat.',
        409,
      )
    }

    const admin = adminClient()

    const { data: letter, error: letterError } = await admin
      .from('letters')
      .select(
        `id, created_by, employee_id, letter_type_id, status, purpose, destination, activity_name,
         activity_date, start_time, end_time, departure_time, return_time, letter_date,
         vehicle_plate, notes, template_version_id,
         letter_type:letter_types!letters_letter_type_id_fkey(code, name),
         employee:employees!letters_employee_id_fkey(id, full_name, position, nip)`,
      )
      .eq('id', letterId)
      .maybeSingle()

    if (letterError) throw new HttpError('Gagal memuat surat.', 500)
    if (!letter) throw new HttpError('Surat tidak ditemukan.', 404)
    if (!PENDING_STATUSES.includes(letter.status)) {
      throw new HttpError('Surat ini sudah diproses.', 409)
    }

    const { data: signature, error: signatureError } = await admin
      .from('signature_versions')
      .select('id, file_path, version')
      .eq('is_active', true)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (signatureError) throw new HttpError('Gagal memuat tanda tangan.', 500)
    if (!signature) {
      throw new HttpError('Tanda tangan Perbekel belum aktif. Unggah tanda tangan terlebih dahulu.', 409)
    }

    let templatePath: string | null = null
    if (letter.template_version_id) {
      const { data: boundTemplate } = await admin
        .from('letter_templates')
        .select('docx_path')
        .eq('id', letter.template_version_id)
        .maybeSingle()
      templatePath = boundTemplate?.docx_path || null
    }
    if (!templatePath) {
      const { data: activeTemplate } = await admin
        .from('letter_templates')
        .select('docx_path')
        .eq('letter_type_id', letter.letter_type_id)
        .eq('is_active', true)
        .order('version', { ascending: false })
        .limit(1)
        .maybeSingle()
      templatePath = activeTemplate?.docx_path || null
    }
    if (!templatePath) throw new HttpError('Template surat tidak ditemukan.', 409)

    const { data: versions, error: versionsError } = await admin
      .from('letter_versions')
      .select('version_number')
      .eq('letter_id', letterId)
    if (versionsError) throw new HttpError('Gagal memuat versi surat.', 500)

    const nextVersion =
      Math.max(0, ...(versions || []).map((row) => Number(row.version_number) || 0)) + 1

    const [templateBytes, signatureBytes] = await Promise.all([
      downloadObject('templates', templatePath),
      downloadObject('signatures', signature.file_path),
    ])

    // Supabase tanpa tipe hasil generate dapat mengembalikan relasi sebagai array.
    const letterTypeJoin = Array.isArray(letter.letter_type)
      ? letter.letter_type[0]
      : letter.letter_type
    const employeeJoin = Array.isArray(letter.employee) ? letter.employee[0] : letter.employee
    const letterTypeCode = letterTypeJoin?.code === 'izin' ? 'izin' : 'spt'

    const docx = await renderLetterBytes({
      letter: { ...letter, letter_type: letterTypeJoin, employee: employeeJoin },
      templateBytes,
      letterTypeCode,
      signatureBytes,
    })

    const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 8)
    const docxPath = `${letterId}/v${nextVersion}-signed-${suffix}.docx`
    await uploadObject('letters', docxPath, docx, DOCX_MIME)

    const { data: result, error: rpcError } = await admin.rpc('approve_letter_atomic', {
      p_letter_id: letterId,
      p_approver: profile.id,
      p_docx_path: docxPath,
      p_signature_version_id: signature.id,
      p_note: note,
      p_letter_type_code: letterTypeCode,
      p_letter_type_name: letterTypeJoin?.name || 'Surat',
    })

    if (rpcError) {
      await removeObject('letters', docxPath)
      const message = rpcError.message || 'Gagal menyetujui surat.'
      throw new HttpError(message, message.includes('sudah diproses') ? 409 : 500)
    }

    const stored = (result || {}) as {
      version_id?: string
      version_number?: number
    }
    const versionNumber = stored.version_number || nextVersion

    let pdfStatus = 'pending'
    if (stored.version_id) {
      const pdf = await tryGeneratePdf({ letterId, versionNumber, docxBytes: docx })
      await updateVersionPdf(stored.version_id, pdf)
      pdfStatus = pdf.status
    }

    return json(
      {
        letterId,
        versionId: stored.version_id,
        versionNumber,
        status: 'approved',
        pdfStatus,
      },
      200,
      req,
    )
  } catch (error) {
    return fail(error, req)
  }
})
