import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { IImportFileStore } from '../../../domain/repositories/IImportFileStore';

export class PostgresImportFileStore implements IImportFileStore {
  constructor(private readonly pool: Pool) {}

  async save(buffer: Buffer): Promise<string> {
    const id = uuidv4();
    await this.pool.query('INSERT INTO import_file_store (id, data) VALUES ($1, $2)', [id, buffer]);
    return id;
  }

  async load(id: string): Promise<Buffer> {
    const result = await this.pool.query('SELECT data FROM import_file_store WHERE id = $1', [id]);
    return result.rows[0].data as Buffer;
  }

  async delete(id: string): Promise<void> {
    await this.pool.query('DELETE FROM import_file_store WHERE id = $1', [id]);
  }
}
