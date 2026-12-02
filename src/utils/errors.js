export function getErrorMessage(error) {
  if (!error) return 'Terjadi kesalahan yang tidak diketahui.'
  if (typeof error === 'string') return error

  // Supabase FunctionsHttpError menyimpan response di context.
  if (error.context && typeof error.context.json === 'function') {
    // Pemanggil dapat membaca body secara async; sediakan pesan umum.
    return error.message || 'Permintaan ke server gagal.'
  }
  if (error.message) return error.message
  if (error.error_description) return error.error_description
  return 'Terjadi kesalahan. Silakan coba lagi.'
}

export async function extractFunctionError(error) {
  if (!error) return new Error('Permintaan gagal.')
  if (error.context && typeof error.context.json === 'function') {
    try {
      const payload = await error.context.clone().json()
      if (payload?.error) return new Error(payload.error)
      if (payload?.message) return new Error(payload.message)
    } catch {
      // abaikan
    }
  }
  return new Error(getErrorMessage(error))
}

export function isNetworkError(error) {
  const message = String(error?.message || '').toLowerCase()
  return message.includes('failed to fetch') || message.includes('networkerror')
}
