import { fail, json, optionsResponse, readJson } from '../_shared/http.ts'
import { HttpError } from '../_shared/errors.ts'
import { requirePerbekel } from '../_shared/auth.ts'
import { logActivity } from '../_shared/activity.ts'
import { PNG_MIME } from '../_shared/constants.ts'
import { isPng } from '../_shared/docx.ts'
import { adminClient } from '../_shared/supabase.ts'
import { uploadObject } from '../_shared/storage.ts'
import { assertUuid } from '../_shared/validation.ts'

interface ActivateBody {
  action?: string
  id?: string
}

function maxBytes(): number {
  const configured = Number(Deno.env.get('SIGNATURE_MAX_BYTES') || 0)
  return Number.isFinite(configured) && configured > 0 ? configured : 2 * 1024 * 1024
}

Deno.serve(async (req) => {
  const preflight = optionsResponse(req)
  if (preflight) return preflight

  try {
    if (req.method !== 'POST') throw new HttpError('Metode tidak diizinkan.', 405)
    const { profile } = await requirePerbekel(req)
    const admin = adminClient()
    const contentType = req.headers.get('Content-Type') || ''

    if (contentType.includes('application/json')) {
      const body = await readJson<ActivateBody>(req)
      if (body.action !== 'activate') {
        throw new HttpError('Aksi tanda tangan tidak dikenal.', 400)
      }
      const id = assertUuid(body.id, 'ID tanda tangan')

      const { data: version, error: findError } = await admin
        .from('signature_versions')
        .select('id, version')
        .eq('id', id)
        .maybeSingle()
      if (findError) throw new HttpError('Gagal memuat tanda tangan.', 500)
      if (!version) throw new HttpError('Versi tanda tangan tidak ditemukan.', 404)

      const { error: rpcError } = await admin.rpc('activate_signature_atomic', { p_id: id })
      if (rpcError) throw new HttpError('Gagal mengaktifkan tanda tangan.', 500)

      await logActivity({
        actorId: profile.id,
        action: 'signature.activated',
        entityType: 'signature_version',
        entityId: id,
        metadata: { version: version.version },
      })

      return json({ ok: true, id, version: version.version }, 200, req)
    }

    const form = await req.formData()
    const file = form.get('file')
    if (!(file instanceof File)) {
      throw new HttpError('Berkas tanda tangan wajib diunggah.', 400)
    }
    if (file.size === 0) throw new HttpError('Berkas tanda tangan kosong.', 400)
    if (file.size > maxBytes()) {
      throw new HttpError('Ukuran tanda tangan maksimal 2 MB.', 400)
    }

    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!isPng(bytes)) {
      throw new HttpError('Tanda tangan harus berupa berkas PNG.', 400)
    }

    const { data: latest, error: versionError } = await admin
      .from('signature_versions')
      .select('version')
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (versionError) throw new HttpError('Gagal menentukan versi tanda tangan.', 500)

    const version = (latest?.version || 0) + 1
    const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 8)
    const path = `v${version}-${suffix}.png`

    await uploadObject('signatures', path, bytes, PNG_MIME)

    const { data: inserted, error: insertError } = await admin
      .from('signature_versions')
      .insert({
        file_path: path,
        file_size: file.size,
        version,
        is_active: false,
        uploaded_by: profile.id,
      })
      .select('id')
      .single()

    if (insertError || !inserted) {
      throw new HttpError('Gagal menyimpan versi tanda tangan.', 500)
    }

    const { error: rpcError } = await admin.rpc('activate_signature_atomic', {
      p_id: inserted.id,
    })
    if (rpcError) {
      await admin.from('signature_versions').delete().eq('id', inserted.id)
      throw new HttpError('Gagal mengaktifkan tanda tangan.', 500)
    }

    await admin.from('settings').upsert(
      [
        {
          key: 'signature_enabled',
          value: true,
          updated_by: profile.id,
          updated_at: new Date().toISOString(),
        },
      ],
      { onConflict: 'key' },
    )

    await logActivity({
      actorId: profile.id,
      action: 'signature.uploaded',
      entityType: 'signature_version',
      entityId: inserted.id,
      metadata: { version },
    })

    return json({ ok: true, id: inserted.id, version }, 200, req)
  } catch (error) {
    return fail(error, req)
  }
})
