import { fail, json, optionsResponse, readJson } from '../_shared/http.ts'
import { HttpError } from '../_shared/errors.ts'
import { requireStaff } from '../_shared/auth.ts'
import { LETTER_TYPES, isLetterCode } from '../_shared/constants.ts'
import {
  renderLetterBytes,
  tryGeneratePdf,
  updateVersionPdf,
  uploadLetterDocx,
} from '../_shared/documents.ts'
import { downloadObject, removeObject } from '../_shared/storage.ts'
import { adminClient } from '../_shared/supabase.ts'
import { cleanDate, cleanText, cleanTime } from '../_shared/validation.ts'

interface CreateLetterBody {
  letterType?: string
  issuanceMethod?: string
  purpose?: string
  destination?: string | null
  activityName?: string | null
  activityDate?: string | null
  startTime?: string | null
  endTime?: string | null
  departureTime?: string | null
  returnTime?: string | null
  vehiclePlate?: string | null
  letterDate?: string | null
  notes?: string | null
}

Deno.serve(async (req) => {
  const preflight = optionsResponse(req)
  if (preflight) return preflight

  try {
    if (req.method !== 'POST') throw new HttpError('Metode tidak diizinkan.', 405)
    const { profile } = await requireStaff(req)

    const body = await readJson<CreateLetterBody>(req)
    const letterType = String(body.letterType || '')
    if (!isLetterCode(letterType)) throw new HttpError('Jenis surat tidak dikenal.', 400)

    const method = body.issuanceMethod === 'direct' ? 'direct' : body.issuanceMethod === 'approval' ? 'approval' : null
    if (!method) throw new HttpError('Metode penerbitan tidak valid.', 400)

    const purpose = cleanText(body.purpose, {
      label: 'Keperluan',
      min: 3,
      max: 500,
      required: true,
    }) as string
    const letterDate = cleanDate(body.letterDate, 'Tanggal surat', true) as string

    let destination: string | null = null
    let activityName: string | null = null
    let activityDate: string | null = null
    let startTime: string | null = null
    let endTime: string | null = null
    let departureTime: string | null = null
    let returnTime: string | null = null
    let vehiclePlate: string | null = null

    if (letterType === 'spt') {
      activityName = cleanText(body.activityName, {
        label: 'Acara/kegiatan',
        min: 3,
        max: 300,
        required: true,
      }) as string
      destination = cleanText(body.destination, {
        label: 'Tempat kegiatan',
        min: 3,
        max: 300,
        required: true,
      }) as string
      activityDate = cleanDate(body.activityDate, 'Tanggal kegiatan', true) as string
      startTime = cleanTime(body.startTime, 'Jam mulai')
      endTime = cleanTime(body.endTime, 'Jam selesai')
      if (startTime && endTime && endTime <= startTime) {
        throw new HttpError('Jam selesai harus lebih besar dari jam mulai.', 400)
      }
      vehiclePlate = cleanText(body.vehiclePlate, { label: 'Nopol kendaraan', max: 20 })
    } else {
      destination = cleanText(body.destination, { label: 'Tempat tujuan', max: 300 })
      activityName = cleanText(body.activityName, { label: 'Kegiatan', max: 300 })
      activityDate = cleanDate(body.activityDate, 'Tanggal kegiatan', false)
      startTime = cleanTime(body.startTime, 'Jam mulai')
      endTime = cleanTime(body.endTime, 'Jam selesai')
      departureTime = cleanTime(body.departureTime, 'Jam keluar', true)
      returnTime = cleanTime(body.returnTime, 'Jam datang')
      if (departureTime && returnTime && returnTime <= departureTime) {
        throw new HttpError('Jam datang harus lebih besar dari jam keluar.', 400)
      }
      vehiclePlate = cleanText(body.vehiclePlate, { label: 'Nopol kendaraan', max: 20 })
    }

    const notes = cleanText(body.notes, { label: 'Catatan', max: 1000 })
    const type = LETTER_TYPES[letterType]
    const admin = adminClient()

    const { data: employee, error: employeeError } = await admin
      .from('employees')
      .select('id, full_name, position, nip, address, is_active')
      .eq('id', profile.employee_id)
      .maybeSingle()

    if (employeeError) throw new HttpError('Gagal memuat data pegawai.', 500)
    if (!employee || !employee.is_active) {
      throw new HttpError('Data pegawai tidak ditemukan atau tidak aktif.', 403)
    }

    const { data: template, error: templateError } = await admin
      .from('letter_templates')
      .select('id, version, docx_path')
      .eq('letter_type_id', type.id)
      .eq('is_active', true)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle()

    if (templateError) throw new HttpError('Gagal memuat template aktif.', 500)
    if (!template) {
      throw new HttpError(`Template ${type.shortLabel} belum tersedia. Hubungi Perbekel.`, 409)
    }

    const templateBytes = await downloadObject('templates', template.docx_path)
    const docx = await renderLetterBytes({
      letter: {
        employee,
        purpose,
        destination,
        activity_name: activityName,
        activity_date: activityDate,
        start_time: startTime,
        end_time: endTime,
        departure_time: departureTime,
        return_time: returnTime,
        vehicle_plate: vehiclePlate,
        letter_date: letterDate,
      },
      templateBytes,
      letterTypeCode: letterType,
    })

    const letterId = crypto.randomUUID()
    const docxPath = await uploadLetterDocx(letterId, 1, docx)
    const status = method === 'direct' ? 'printed_pending_approval' : 'pending_approval'

    const { data: result, error: rpcError } = await admin.rpc('create_letter_atomic', {
      p_created_by: profile.id,
      p_employee_id: employee.id,
      p_letter_type_id: type.id,
      p_status: status,
      p_purpose: purpose,
      p_destination: destination,
      p_activity_name: activityName,
      p_activity_date: activityDate,
      p_start_time: startTime,
      p_end_time: endTime,
      p_departure_time: departureTime,
      p_return_time: returnTime,
      p_letter_date: letterDate,
      p_vehicle_plate: vehiclePlate,
      p_notes: notes,
      p_issuance_method: method,
      p_template_version_id: template.id,
      p_docx_path: docxPath,
      p_letter_type_code: letterType,
      p_letter_type_name: type.name,
      p_employee_name: employee.full_name,
      p_letter_id: letterId,
    })

    if (rpcError) {
      await removeObject('letters', docxPath)
      const message = rpcError.message || 'Gagal membuat surat.'
      throw new HttpError(message, 500)
    }

    const stored = (result || {}) as {
      letter_id?: string
      version_id?: string
      status?: string
    }
    const storedLetterId = stored.letter_id || letterId
    const versionId = stored.version_id

    let pdfStatus = 'pending'
    if (versionId) {
      const pdf = await tryGeneratePdf({ letterId: storedLetterId, versionNumber: 1, docxBytes: docx })
      await updateVersionPdf(versionId, pdf)
      pdfStatus = pdf.status
    }

    return json(
      {
        letterId: storedLetterId,
        versionId,
        status: stored.status || status,
        pdfStatus,
      },
      200,
      req,
    )
  } catch (error) {
    return fail(error, req)
  }
})
