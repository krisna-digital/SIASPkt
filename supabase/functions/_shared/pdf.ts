import { HttpError } from './errors.ts'
import { DOCX_MIME, PDF_MIME } from './constants.ts'

export type ConverterKind = 'cloudconvert' | 'gotenberg' | 'none'

export function converterKind(): ConverterKind {
  const value = (Deno.env.get('PDF_CONVERTER') || 'none').toLowerCase()
  if (value === 'cloudconvert' || value === 'gotenberg') return value
  return 'none'
}

export function pdfConverterConfigured(): boolean {
  return converterKind() !== 'none'
}

/**
 * Mengonversi DOCX menjadi PDF melalui backend. Tidak pernah memakai
 * tangkapan layar HTML. Mengembalikan null bila konverter dinonaktifkan.
 */
export async function convertToPdf(docx: Uint8Array, filename = 'surat.docx'): Promise<Uint8Array | null> {
  const kind = converterKind()
  if (kind === 'none') return null
  if (kind === 'cloudconvert') return convertWithCloudConvert(docx, filename)
  return convertWithGotenberg(docx, filename)
}

async function convertWithGotenberg(docx: Uint8Array, filename: string): Promise<Uint8Array> {
  const baseUrl = (Deno.env.get('GOTENBERG_URL') || '').replace(/\/+$/, '')
  if (!baseUrl) {
    throw new HttpError('GOTENBERG_URL belum diatur.', 500)
  }

  const form = new FormData()
  form.append('files', new Blob([docx], { type: DOCX_MIME }), filename)

  const headers: Record<string, string> = {}
  const username = Deno.env.get('GOTENBERG_USERNAME')
  const password = Deno.env.get('GOTENBERG_PASSWORD')
  if (username && password) {
    headers.Authorization = `Basic ${btoa(`${username}:${password}`)}`
  }

  const response = await fetch(`${baseUrl}/forms/libreoffice/convert`, {
    method: 'POST',
    headers,
    body: form,
    signal: AbortSignal.timeout(120000),
  })

  if (!response.ok) {
    const detail = await safeText(response)
    throw new HttpError(`Gotenberg gagal mengonversi PDF (${response.status}). ${detail}`, 502)
  }

  return new Uint8Array(await response.arrayBuffer())
}

interface CloudConvertTask {
  id: string
  name: string
  status: string
  message?: string
  result?: {
    form?: { url: string; parameters: Record<string, string> }
    files?: Array<{ url: string; filename?: string }>
  }
}

interface CloudConvertJob {
  data: {
    id: string
    status: string
    tasks: CloudConvertTask[]
  }
}

async function convertWithCloudConvert(docx: Uint8Array, filename: string): Promise<Uint8Array> {
  const apiKey = Deno.env.get('CLOUDCONVERT_API_KEY')
  if (!apiKey) {
    throw new HttpError('CLOUDCONVERT_API_KEY belum diatur.', 500)
  }
  const sandbox = (Deno.env.get('CLOUDCONVERT_SANDBOX') || '').toLowerCase() === 'true'
  const base = sandbox ? 'https://api.sandbox.cloudconvert.com/v2' : 'https://api.cloudconvert.com/v2'
  const headers = {
    Authorization: `Bearer ${apiKey}`,
    'Content-Type': 'application/json',
  }

  const createResponse = await fetch(`${base}/jobs`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      tasks: {
        'import-1': { operation: 'import/upload' },
        'convert-1': {
          operation: 'convert',
          input: 'import-1',
          input_format: 'docx',
          output_format: 'pdf',
        },
        'export-1': { operation: 'export/url', input: 'convert-1', inline: false },
      },
      tag: 'sias-desa-pekutatan',
    }),
    signal: AbortSignal.timeout(30000),
  })

  if (!createResponse.ok) {
    const detail = await safeText(createResponse)
    throw new HttpError(`CloudConvert menolak pekerjaan (${createResponse.status}). ${detail}`, 502)
  }

  const job = (await createResponse.json()) as CloudConvertJob
  const jobId = job.data.id
  const uploadTask = job.data.tasks.find((task) => task.name === 'import-1')
  const form = uploadTask?.result?.form
  if (!form) {
    throw new HttpError('CloudConvert tidak mengembalikan formulir unggah.', 502)
  }

  const uploadForm = new FormData()
  for (const [key, value] of Object.entries(form.parameters || {})) {
    uploadForm.append(key, value)
  }
  uploadForm.append('file', new Blob([docx], { type: DOCX_MIME }), filename)

  const uploadResponse = await fetch(form.url, {
    method: 'POST',
    body: uploadForm,
    signal: AbortSignal.timeout(60000),
  })
  if (!uploadResponse.ok) {
    throw new HttpError(`CloudConvert gagal menerima berkas (${uploadResponse.status}).`, 502)
  }

  const deadline = Date.now() + 120000
  let finished: CloudConvertJob | null = null

  while (Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 2000))
    const pollResponse = await fetch(`${base}/jobs/${jobId}`, {
      headers: { Authorization: `Bearer ${apiKey}` },
      signal: AbortSignal.timeout(30000),
    })
    if (!pollResponse.ok) continue
    const current = (await pollResponse.json()) as CloudConvertJob
    if (current.data.status === 'finished') {
      finished = current
      break
    }
    if (current.data.status === 'error') {
      const failed = current.data.tasks.find((task) => task.status === 'error')
      throw new HttpError(`CloudConvert gagal: ${failed?.message || 'pekerjaan error'}.`, 502)
    }
  }

  if (!finished) {
    throw new HttpError('Konversi PDF melebihi batas waktu.', 504)
  }

  const exportTask = finished.data.tasks.find((task) => task.name === 'export-1')
  const fileUrl = exportTask?.result?.files?.[0]?.url
  if (!fileUrl) {
    throw new HttpError('CloudConvert tidak menghasilkan berkas PDF.', 502)
  }

  const downloadResponse = await fetch(fileUrl, { signal: AbortSignal.timeout(60000) })
  if (!downloadResponse.ok) {
    throw new HttpError('Gagal mengunduh hasil PDF.', 502)
  }
  return new Uint8Array(await downloadResponse.arrayBuffer())
}

async function safeText(response: Response): Promise<string> {
  try {
    return (await response.text()).slice(0, 300)
  } catch {
    return ''
  }
}

export { PDF_MIME }
