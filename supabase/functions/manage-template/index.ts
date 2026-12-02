import { fail, json, optionsResponse, readJson } from '../_shared/http.ts'
import { HttpError } from '../_shared/errors.ts'
import { requirePerbekel } from '../_shared/auth.ts'
import { logActivity } from '../_shared/activity.ts'
import { DOCX_MIME, LETTER_TYPES, isLetterCode } from '../_shared/constants.ts'
import { assertTemplateValid } from '../_shared/docx.ts'
import { adminClient } from '../_shared/supabase.ts'
import { removeObject, uploadObject } from '../_shared/storage.ts'
import { assertUuid, cleanText } from '../_shared/validation.ts'

interface ActivateBody {
  action?: string
  id?: string
}

function maxBytes(): number {
  const configured = Number(Deno.env.get('TEMPLATE_MAX_BYTES') || 0)
  return Number.isFinite(configured) && configured > 0 ? configured : 10 * 1024 * 1024
}

function isZip(bytes: Uint8Array): boolean {
  return bytes.length > 4 && bytes[0] === 0x50 && bytes[1] === 0x4b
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
        throw new HttpError('Aksi template tidak dikenal.', 400)
      }
      const id = assertUuid(body.id, 'ID template')

      const { data: template, error: findError } = await admin
        .from('letter_templates')
        .select('id, version, letter_type_id')
        .eq('id', id)
        .maybeSingle()
      if (findError) throw new HttpError('Gagal memuat template.', 500)
      if (!template) throw new HttpError('Template tidak ditemukan.', 404)

      const { error: rpcError } = await admin.rpc('activate_template_atomic', { p_id: id })
      if (rpcError) throw new HttpError('Gagal mengaktifkan template.', 500)

      await logActivity({
        actorId: profile.id,
        action: 'template.activated',
        entityType: 'letter_template',
        entityId: id,
        metadata: { version: template.version, letter_type_id: template.letter_type_id },
      })

      return json({ ok: true, id, version: template.version }, 200, req)
    }

    const form = await req.formData()
    const letterType = String(form.get('letterType') || '')
    if (!isLetterCode(letterType)) {
      throw new HttpError('Jenis surat tidak dikenal.', 400)
    }

    const name = cleanText(form.get('name'), {
      label: 'Nama template',
      min: 3,
      max: 120,
      required: true,
    }) as string

    const file = form.get('file')
    if (!(file instanceof File)) {
      throw new HttpError('Berkas template wajib diunggah.', 400)
    }
    if (file.size === 0) throw new HttpError('Berkas template kosong.', 400)
    if (file.size > maxBytes()) {
      throw new HttpError('Ukuran template maksimal 10 MB.', 400)
    }
    if (!/\.docx$/i.test(file.name) && !file.type.includes('wordprocessingml')) {
      throw new HttpError('Berkas template harus berformat DOCX.', 400)
    }

    const bytes = new Uint8Array(await file.arrayBuffer())
    if (!isZip(bytes)) throw new HttpError('Berkas DOCX tidak valid.', 400)

    assertTemplateValid(bytes, letterType)

    const type = LETTER_TYPES[letterType]
    const { data: latest, error: versionError } = await admin
      .from('letter_templates')
      .select('version')
      .eq('letter_type_id', type.id)
      .order('version', { ascending: false })
      .limit(1)
      .maybeSingle()
    if (versionError) throw new HttpError('Gagal menentukan versi template.', 500)

    const version = (latest?.version || 0) + 1
    const suffix = crypto.randomUUID().replace(/-/g, '').slice(0, 8)
    const path = `${letterType}/v${version}-${suffix}.docx`

    await uploadObject('templates', path, bytes, DOCX_MIME)

    const { data: inserted, error: insertError } = await admin
      .from('letter_templates')
      .insert({
        letter_type_id: type.id,
        name,
        version,
        docx_path: path,
        file_size: file.size,
        is_active: false,
        uploaded_by: profile.id,
      })
      .select('id')
      .single()

    if (insertError || !inserted) {
      await removeObject('templates', path)
      throw new HttpError('Gagal menyimpan template.', 500)
    }

    const { error: rpcError } = await admin.rpc('activate_template_atomic', {
      p_id: inserted.id,
    })
    if (rpcError) {
      await admin.from('letter_templates').delete().eq('id', inserted.id)
      await removeObject('templates', path)
      throw new HttpError('Gagal mengaktifkan template.', 500)
    }

    await logActivity({
      actorId: profile.id,
      action: 'template.uploaded',
      entityType: 'letter_template',
      entityId: inserted.id,
      metadata: { version, letter_type: letterType },
    })

    return json(
      { ok: true, id: inserted.id, version, letterType, path },
      200,
      req,
    )
  } catch (error) {
    return fail(error, req)
  }
})
