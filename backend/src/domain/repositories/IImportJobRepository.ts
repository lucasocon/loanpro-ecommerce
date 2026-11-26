import { ImportError, ImportJob } from '../entities/ImportJob';

export interface IImportJobRepository {
  create(filename: string): Promise<ImportJob>;
  complete(id: string, importedRows: number, failedRows: number, errors: ImportError[]): Promise<ImportJob>;
  findById(id: string): Promise<ImportJob | null>;
}
