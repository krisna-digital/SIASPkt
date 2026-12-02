import { adminClient } from './supabase.ts'

export interface ActivityInput {
  actorId: string | null
  action: string
  entityType?: string | null
  entityId?: string | null
  metadata?: Record<string, unknown>
}

/** Mencatat aktivitas. Kegagalan pencatatan tidak boleh menggagalkan aksi utama. */
export async function logActivity(input: ActivityInput): Promise<void> {
  try {
    const { error } = await adminClient().from('activity_logs').insert({
      actor_id: input.actorId,
      action: input.action.slice(0, 80),
      entity_type: input.entityType || null,
      entity_id: input.entityId || null,
      metadata: input.metadata || {},
    })
    if (error) console.error('logActivity:', error.message)
  } catch (error) {
    console.error('logActivity:', error)
  }
}
