import { ImportError, ImportJob } from '../entities/ImportJob';

export interface IImportJobRepository {
  create(filename: string): Promise<ImportJob>;
  complete(id: string, totalRows: number, importedRows: number, failedRows: number, errors: ImportError[]): Promise<ImportJob>;
  fail(id: string): Promise<void>;
  findById(id: string): Promise<ImportJob | null>;
}
