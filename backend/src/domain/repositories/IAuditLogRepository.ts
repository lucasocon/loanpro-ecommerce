export type AuditAction = 'create' | 'update' | 'delete';

export interface IAuditLogRepository {
  log(entityType: string, entityId: string, action: AuditAction, payload?: Record<string, unknown>): Promise<void>;
}
