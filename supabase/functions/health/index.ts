import { fail, json, optionsResponse } from '../_shared/http.ts'
import { adminClient } from '../_shared/supabase.ts'

Deno.serve(async (req) => {
  const preflight = optionsResponse(req)
  if (preflight) return preflight

  try {
    let database: 'ok' | 'error' = 'ok'
    try {
      const { error } = await adminClient()
        .from('letter_types')
        .select('id', { count: 'exact', head: true })
      if (error) database = 'error'
    } catch {
      database = 'error'
    }

    return json(
      {
        ok: database === 'ok',
        service: 'sias-desa-pekutatan',
        database,
        time: new Date().toISOString(),
      },
      database === 'ok' ? 200 : 503,
      req,
    )
  } catch (error) {
    return fail(error, req)
  }
})
