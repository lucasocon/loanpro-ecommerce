import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { AuditAction, IAuditLogRepository } from '../../../domain/repositories/IAuditLogRepository';

export class PostgresAuditLogRepository implements IAuditLogRepository {
  constructor(private readonly pool: Pool) {}

  async log(entityType: string, entityId: string, action: AuditAction, payload?: Record<string, unknown>): Promise<void> {
    await this.pool.query(
      `INSERT INTO audit_log (id, entity_type, entity_id, action, payload)
       VALUES ($1, $2, $3, $4, $5)`,
      [uuidv4(), entityType, entityId, action, payload ? JSON.stringify(payload) : null]
    );
  }
}
