import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { ImportError, ImportJob } from '../../../domain/entities/ImportJob';
import { IImportJobRepository } from '../../../domain/repositories/IImportJobRepository';

export class PostgresImportJobRepository implements IImportJobRepository {
  constructor(private readonly pool: Pool) {}

  async create(filename: string): Promise<ImportJob> {
    const id = uuidv4();
    const result = await this.pool.query(
      `INSERT INTO import_jobs (id, filename) VALUES ($1, $2) RETURNING *`,
      [id, filename]
    );
    return this.mapJob(result.rows[0], []);
  }

  async complete(id: string, totalRows: number, importedRows: number, failedRows: number, errors: ImportError[]): Promise<ImportJob> {
    const status = failedRows === totalRows && totalRows > 0 ? 'failed' : 'completed';

    await this.pool.query(
      `UPDATE import_jobs
       SET status = $1, total_rows = $2, imported_rows = $3, failed_rows = $4, completed_at = NOW()
       WHERE id = $5`,
      [status, totalRows, importedRows, failedRows, id]
    );

    if (errors.length > 0) {
      await this.pool.query(
        `INSERT INTO import_errors (id, import_job_id, row_number, field, raw_value, message)
         SELECT gen_random_uuid(), $1, unnest($2::int[]), unnest($3::text[]), unnest($4::text[]), unnest($5::text[])`,
        [
          id,
          errors.map((e) => e.rowNumber),
          errors.map((e) => e.field ?? null),
          errors.map((e) => e.rawValue ?? null),
          errors.map((e) => e.message),
        ]
      );
    }

    const updated = await this.pool.query(`SELECT * FROM import_jobs WHERE id = $1`, [id]);
    const errorsResult = await this.pool.query(
      `SELECT * FROM import_errors WHERE import_job_id = $1 ORDER BY row_number`,
      [id]
    );

    return this.mapJob(updated.rows[0], errorsResult.rows);
  }

  async fail(id: string): Promise<void> {
    await this.pool.query(
      `UPDATE import_jobs SET status = 'failed', completed_at = NOW() WHERE id = $1`,
      [id]
    );
  }

  async findById(id: string): Promise<ImportJob | null> {
    const result = await this.pool.query(`SELECT * FROM import_jobs WHERE id = $1`, [id]);
    if (!result.rows[0]) return null;
    const errors = await this.pool.query(
      `SELECT * FROM import_errors WHERE import_job_id = $1 ORDER BY row_number`,
      [id]
    );
    return this.mapJob(result.rows[0], errors.rows);
  }

  private mapJob(row: Record<string, unknown>, errorRows: Record<string, unknown>[]): ImportJob {
    return {
      id: row.id as string,
      filename: row.filename as string,
      status: row.status as ImportJob['status'],
      totalRows: parseInt(row.total_rows as string, 10) || 0,
      importedRows: parseInt(row.imported_rows as string, 10) || 0,
      failedRows: parseInt(row.failed_rows as string, 10) || 0,
      errors: errorRows.map((e) => ({
        rowNumber: parseInt(e.row_number as string, 10),
        field: (e.field as string) ?? null,
        rawValue: (e.raw_value as string) ?? null,
        message: e.message as string,
      })),
      createdAt: new Date(row.created_at as string),
      completedAt: row.completed_at ? new Date(row.completed_at as string) : null,
    };
  }
}
