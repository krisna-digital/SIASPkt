import { fail, json, optionsResponse, readJson } from '../_shared/http.ts'
import { HttpError } from '../_shared/errors.ts'
import { requirePerbekel } from '../_shared/auth.ts'
import { logActivity } from '../_shared/activity.ts'
import { adminClient } from '../_shared/supabase.ts'
import { cleanText } from '../_shared/validation.ts'

interface SettingsBody {
  village_identity?: Record<string, unknown>
  letter_number_pattern?: string
  signature_enabled?: boolean
  timezone?: string
}

Deno.serve(async (req) => {
  const preflight = optionsResponse(req)
  if (preflight) return preflight

  try {
    if (req.method !== 'POST') throw new HttpError('Metode tidak diizinkan.', 405)
    const { profile } = await requirePerbekel(req)

    const body = await readJson<SettingsBody>(req)
    const rows: Array<{ key: string; value: unknown; updated_by: string }> = []

    if (body.village_identity !== undefined) {
      const identity = body.village_identity
      if (!identity || typeof identity !== 'object') {
        throw new HttpError('Identitas desa tidak valid.', 400)
      }
      rows.push({
        key: 'village_identity',
        value: {
          government: cleanText(identity.government, {
            label: 'Nama pemerintah',
            min: 3,
            max: 120,
            required: true,
          }),
          district: cleanText(identity.district, {
            label: 'Kecamatan',
            min: 3,
            max: 120,
            required: true,
          }),
          village: cleanText(identity.village, {
            label: 'Desa',
            min: 3,
            max: 120,
            required: true,
          }),
          address: cleanText(identity.address, {
            label: 'Alamat',
            min: 5,
            max: 300,
            required: true,
          }),
          perbekel_name: cleanText(identity.perbekel_name, {
            label: 'Nama Perbekel',
            min: 3,
            max: 120,
            required: true,
          }),
          postal_code: cleanText(identity.postal_code, {
            label: 'Kode pos',
            max: 20,
          }),
        },
        updated_by: profile.id,
      })
    }

    if (body.letter_number_pattern !== undefined) {
      const pattern = cleanText(body.letter_number_pattern, {
        label: 'Pola nomor surat',
        min: 10,
        max: 200,
        required: true,
      }) as string
      if (!pattern.includes('{tahun}') && !pattern.includes('{year}')) {
        throw new HttpError('Pola nomor surat harus memuat {tahun}.', 400)
      }
      rows.push({
        key: 'letter_number_pattern',
        value: pattern,
        updated_by: profile.id,
      })
    }

    if (body.signature_enabled !== undefined) {
      if (typeof body.signature_enabled !== 'boolean') {
        throw new HttpError('Status tanda tangan tidak valid.', 400)
      }
      rows.push({
        key: 'signature_enabled',
        value: body.signature_enabled,
        updated_by: profile.id,
      })
    }

    if (body.timezone !== undefined) {
      const timezone = cleanText(body.timezone, {
        label: 'Zona waktu',
        max: 64,
        required: true,
      }) as string
      rows.push({ key: 'timezone', value: timezone, updated_by: profile.id })
    }

    if (!rows.length) {
      throw new HttpError('Tidak ada pengaturan yang diubah.', 400)
    }

    const { error } = await adminClient()
      .from('settings')
      .upsert(
        rows.map((row) => ({ ...row, updated_at: new Date().toISOString() })),
        { onConflict: 'key' },
      )
    if (error) throw new HttpError('Gagal menyimpan pengaturan.', 500)

    await logActivity({
      actorId: profile.id,
      action: 'settings.updated',
      entityType: 'settings',
      metadata: { keys: rows.map((row) => row.key) },
    })

    return json({ ok: true, updated: rows.map((row) => row.key) }, 200, req)
  } catch (error) {
    return fail(error, req)
  }
})
