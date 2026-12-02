import { requireSupabase } from '../supabase/client.js'
import { invokeFunction } from './client.js'
import { splitTemplateDocx, analyzeTemplate } from '../../utils/templateSplitter.js'
import { LETTER_TYPES } from '../../utils/constants.js'

export async function listTemplates() {
  const supabase = requireSupabase()
  const { data, error } = await supabase
    .from('letter_templates')
    .select('*, letter_type:letter_types!letter_templates_letter_type_id_fkey(code, name), uploader:profiles!letter_templates_uploaded_by_fkey(full_name)')
    .order('letter_type_id', { ascending: true })
    .order('version', { ascending: false })
  if (error) throw error
  return data || []
}

export async function uploadTemplate({ type, file, name }) {
  const form = new FormData()
  form.append('letterType', type)
  form.append('name', name || `Template ${LETTER_TYPES[type]?.shortLabel || type}`)
  form.append('file', file)
  return invokeFunction('manage-template', form)
}

export async function activateTemplate(id) {
  return invokeFunction('manage-template', { action: 'activate', id })
}

export async function getTemplateDownloadUrl(path) {
  const supabase = requireSupabase()
  const { data, error } = await supabase.storage.from('templates').createSignedUrl(path, 300)
  if (error) throw error
  return data.signedUrl
}

export async function splitTemplateFile(file) {
  const buffer = new Uint8Array(await file.arrayBuffer())
  const parts = splitTemplateDocx(buffer)
  const result = {}
  for (const type of ['spt', 'izin']) {
    const analysis = analyzeTemplate(parts[type], type)
    result[type] = {
      blob: new Blob([parts[type]], {
        type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
      }),
      bytes: parts[type],
      analysis,
    }
  }
  return result
}

export async function downloadTemplate(path, filename) {
  const url = await getTemplateDownloadUrl(path)
  const response = await fetch(url)
  if (!response.ok) throw new Error('Gagal mengunduh template.')
  const blob = await response.blob()
  const objectUrl = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = objectUrl
  link.download = filename || 'template.docx'
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(objectUrl), 1500)
}
