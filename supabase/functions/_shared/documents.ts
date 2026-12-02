import { DOCX_MIME, PDF_MIME, type LetterCode } from './constants.ts'
import { renderLetterDocument } from './docx.ts'
import { buildLetterTemplateData, type LetterForTemplate } from './letterData.ts'
import { convertToPdf, pdfConverterConfigured } from './pdf.ts'
import { loadSettings } from './settings.ts'
import { uploadObject } from './storage.ts'
import { adminClient } from './supabase.ts'

export type PdfStatus = 'pending' | 'ready' | 'failed' | 'skipped'

/** Merender DOCX dari template aktif, data surat, dan tanda tangan opsional. */
export async function renderLetterBytes(input: {
  letter: LetterForTemplate
  templateBytes: Uint8Array
  letterTypeCode: LetterCode
  signatureBytes?: Uint8Array | null
}): Promise<Uint8Array> {
  const settings = await loadSettings()
  const data = buildLetterTemplateData(
    { ...input.letter, letter_type: { code: input.letterTypeCode } },
    settings,
  )
  return renderLetterDocument(input.templateBytes, data, input.signatureBytes || null)
}

export async function uploadLetterDocx(
  letterId: string,
  versionNumber: number,
  bytes: Uint8Array,
): Promise<string> {
  const path = `${letterId}/v${versionNumber}.docx`
  await uploadObject('letters', path, bytes, DOCX_MIME)
  return path
}

export interface PdfResult {
  pdfPath: string | null
  status: PdfStatus
  error?: string
}

/**
 * Mencoba membuat PDF. Kegagalan konversi tidak menggagalkan pembuatan surat:
 * DOCX tetap tersimpan dan status PDF dicatat untuk dicoba ulang.
 */
export async function tryGeneratePdf(input: {
  letterId: string
  versionNumber: number
  docxBytes: Uint8Array
}): Promise<PdfResult> {
  if (!pdfConverterConfigured()) {
    return { pdfPath: null, status: 'skipped' }
  }

  try {
    const pdf = await convertToPdf(
      input.docxBytes,
      `surat-${input.letterId}-v${input.versionNumber}.docx`,
    )
    if (!pdf) return { pdfPath: null, status: 'skipped' }

    const path = `${input.letterId}/v${input.versionNumber}.pdf`
    await uploadObject('letters', path, pdf, PDF_MIME)
    return { pdfPath: path, status: 'ready' }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    console.error('tryGeneratePdf:', message)
    return { pdfPath: null, status: 'failed', error: message.slice(0, 300) }
  }
}

export async function updateVersionPdf(
  versionId: string,
  result: PdfResult,
): Promise<void> {
  const { error } = await adminClient()
    .from('letter_versions')
    .update({ pdf_path: result.pdfPath, pdf_status: result.status })
    .eq('id', versionId)

  if (error) {
    console.error('updateVersionPdf:', error.message)
  }
}
