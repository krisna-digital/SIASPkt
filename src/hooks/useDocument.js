import { useEffect, useState } from 'react'
import { api } from '../services/api/index.js'
import { renderLetterDocument } from '../utils/docxRenderer.js'
import { buildLetterTemplateData } from '../utils/letterData.js'
import { downloadBlob, safeFilename } from '../utils/files.js'
import { useSettings } from '../contexts/SettingsContext.jsx'

const DOCX_MIME = 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export function useActiveTemplate(type) {
  const [state, setState] = useState({ template: null, loading: true, error: null })

  useEffect(() => {
    let active = true
    setState({ template: null, loading: true, error: null })
    api
      .getActiveTemplate(type)
      .then((template) => {
        if (!active) return
        if (!template) setState({ template: null, loading: false, error: 'Template aktif belum tersedia.' })
        else setState({ template, loading: false, error: null })
      })
      .catch((error) => {
        if (active) setState({ template: null, loading: false, error: error?.message || 'Gagal memuat template.' })
      })
    return () => {
      active = false
    }
  }, [type])

  return state
}

export function useLetterDocument({ letter, letterType, data, signed = false, enabled = true }) {
  const [state, setState] = useState({ bytes: null, loading: true, error: null })

  const dataKey = JSON.stringify(data || {})

  useEffect(() => {
    if (!enabled) {
      setState({ bytes: null, loading: false, error: null })
      return undefined
    }
    let active = true
    setState((current) => ({ ...current, loading: true, error: null }))

    async function load() {
      try {
        if (letter?.versions?.length) {
          const versions = [...letter.versions].sort((a, b) => a.version_number - b.version_number)
          const preferred = signed
            ? [...versions].reverse().find((version) => version.is_signed) || versions[versions.length - 1]
            : versions[0]
          if (preferred) {
            try {
              const { url } = await api.getDocumentUrl({ versionId: preferred.id, kind: 'docx' })
              const response = await fetch(url)
              if (!response.ok) throw new Error('Gagal mengunduh dokumen.')
              const bytes = new Uint8Array(await response.arrayBuffer())
              if (active) {
                setState({ bytes, loading: false, error: null })
                return
              }
            } catch {
              // Berkas tersimpan tidak dapat diakses: lanjut membuat pratinjau dari template.
            }
          }
        }

        const template = await api.getActiveTemplate(letterType)
        if (!template) throw new Error('Template aktif belum tersedia.')
        let signature = null
        if (signed) {
          try {
            const signatureInfo = await api.getSignatureForPreview()
            signature = signatureInfo?.buffer || null
          } catch {
            signature = null
          }
        }
        const bytes = renderLetterDocument(template.buffer, data, signature)
        if (active) setState({ bytes, loading: false, error: null })
      } catch (error) {
        if (active) setState({ bytes: null, loading: false, error: error?.message || 'Gagal menyiapkan dokumen.' })
      }
    }

    load()
    return () => {
      active = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [letter?.id, letter?.updated_at, letterType, signed, dataKey, enabled])

  return state
}

export function useLetterPreview({ letterType, letter, signed = false, enabled = true }) {
  const { settings } = useSettings()
  const data = letter ? buildLetterTemplateData(letter, settings) : null
  const document = useLetterDocument({
    letter,
    letterType,
    data,
    signed: signed || letter?.status === 'approved',
    enabled: enabled && Boolean(letter),
  })
  return { ...document, data }
}

export async function downloadLetterFile({ versionId, kind = 'docx', filename }) {
  const { url } = await api.getDocumentUrl({ versionId, kind })
  const response = await fetch(url)
  if (!response.ok) throw new Error('Gagal mengunduh berkas.')
  const blob = await response.blob()
  downloadBlob(blob, filename || 'surat.docx')
  return blob
}

export function downloadDraftDocx(bytes, { type, name, date }) {
  if (!bytes) return
  const code = type === 'izin' ? 'Izin-Keluar' : 'SPT'
  const filename = `Draft-${code}-${safeFilename(name || 'Pegawai')}-${date || ''}.docx`
  downloadBlob(new Blob([bytes], { type: DOCX_MIME }), filename)
}
