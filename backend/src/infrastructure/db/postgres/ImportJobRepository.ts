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

  async complete(id: string, importedRows: number, failedRows: number, errors: ImportError[]): Promise<ImportJob> {
    const totalRows = importedRows + failedRows;
    const status = failedRows === totalRows && totalRows > 0 ? 'failed' : 'completed';

    await this.pool.query(
      `UPDATE import_jobs
       SET status = $1, total_rows = $2, imported_rows = $3, failed_rows = $4, completed_at = NOW()
       WHERE id = $5`,
      [status, totalRows, importedRows, failedRows, id]
    );

    if (errors.length > 0) {
      for (const err of errors) {
        await this.pool.query(
          `INSERT INTO import_errors (id, import_job_id, row_number, field, raw_value, message)
           VALUES ($1, $2, $3, $4, $5, $6)`,
          [uuidv4(), id, err.rowNumber, err.field ?? null, err.rawValue ?? null, err.message]
        );
      }
    }

    const updated = await this.pool.query(`SELECT * FROM import_jobs WHERE id = $1`, [id]);
    const errorsResult = await this.pool.query(
      `SELECT * FROM import_errors WHERE import_job_id = $1 ORDER BY row_number`,
      [id]
    );

    return this.mapJob(updated.rows[0], errorsResult.rows);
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
