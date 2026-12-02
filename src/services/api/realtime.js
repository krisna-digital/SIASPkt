import { requireSupabase } from '../supabase/client.js'

export function subscribeLetters({ role, userId, onChange }) {
  const supabase = requireSupabase()
  const filter = role === 'staff' && userId ? `created_by=eq.${userId}` : undefined
  const channel = supabase
    .channel(`letters-${role}-${userId || 'all'}-${Date.now()}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'letters',
        ...(filter ? { filter } : {}),
      },
      (payload) => onChange?.(payload),
    )
    .subscribe()
  return () => {
    supabase.removeChannel(channel)
  }
}

export function subscribeNotifications({ userId, onChange }) {
  const supabase = requireSupabase()
  const channel = supabase
    .channel(`notifications-${userId}-${Date.now()}`)
    .on(
      'postgres_changes',
      {
        event: '*',
        schema: 'public',
        table: 'notifications',
        filter: `user_id=eq.${userId}`,
      },
      (payload) => onChange?.(payload),
    )
    .subscribe()
  return () => {
    supabase.removeChannel(channel)
  }
}
