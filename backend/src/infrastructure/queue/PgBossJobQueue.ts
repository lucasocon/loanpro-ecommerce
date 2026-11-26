import PgBoss from 'pg-boss';
import { IJobQueue } from '../../domain/services/IJobQueue';

export class PgBossJobQueue implements IJobQueue {
  constructor(private readonly boss: PgBoss) {}

  async send(queueName: string, payload: unknown): Promise<void> {
    await this.boss.send(queueName, payload as object);
  }
}
