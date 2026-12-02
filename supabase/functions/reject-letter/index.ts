import { fail, json, optionsResponse, readJson } from '../_shared/http.ts'
import { HttpError } from '../_shared/errors.ts'
import { requirePerbekel } from '../_shared/auth.ts'
import { adminClient } from '../_shared/supabase.ts'
import { assertUuid, cleanText } from '../_shared/validation.ts'

interface RejectBody {
  letterId?: string
  reason?: string
}

Deno.serve(async (req) => {
  const preflight = optionsResponse(req)
  if (preflight) return preflight

  try {
    if (req.method !== 'POST') throw new HttpError('Metode tidak diizinkan.', 405)
    const { profile } = await requirePerbekel(req)

    const body = await readJson<RejectBody>(req)
    const letterId = assertUuid(body.letterId, 'ID surat')
    const reason = cleanText(body.reason, {
      label: 'Alasan penolakan',
      min: 5,
      max: 500,
      required: true,
    }) as string

    const admin = adminClient()
    const { data: letter, error } = await admin
      .from('letters')
      .select('id, letter_type:letter_types!letters_letter_type_id_fkey(code, name)')
      .eq('id', letterId)
      .maybeSingle()

    if (error) throw new HttpError('Gagal memuat surat.', 500)
    if (!letter) throw new HttpError('Surat tidak ditemukan.', 404)

    const letterType = letter.letter_type as { code?: string; name?: string } | null

    const { data: result, error: rpcError } = await admin.rpc('reject_letter_atomic', {
      p_letter_id: letterId,
      p_approver: profile.id,
      p_reason: reason,
      p_letter_type_code: letterType?.code || 'spt',
      p_letter_type_name: letterType?.name || 'Surat',
    })

    if (rpcError) {
      const message = rpcError.message || 'Gagal menolak surat.'
      throw new HttpError(message, message.includes('sudah diproses') ? 409 : 500)
    }

    return json({ letterId, status: 'rejected', result }, 200, req)
  } catch (error) {
    return fail(error, req)
  }
})
