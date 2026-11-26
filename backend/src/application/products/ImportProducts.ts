import { IProductRepository } from '../../domain/repositories/IProductRepository';
import { IImportJobRepository } from '../../domain/repositories/IImportJobRepository';
import { IImportFileStore } from '../../domain/repositories/IImportFileStore';
import { IJobQueue } from '../../domain/services/IJobQueue';
import { ImportError, ImportJob } from '../../domain/entities/ImportJob';
import { CsvParser } from '../csv/CsvParser';
import { CsvValidator } from '../csv/CsvValidator';

export const IMPORT_QUEUE_NAME = 'import-products';

export interface ImportJobPayload {
  jobId: string;
  fileStoreId: string;
}

export class ImportProducts {
  constructor(
    private readonly productRepository: IProductRepository,
    private readonly importJobRepository: IImportJobRepository,
    private readonly jobQueue: IJobQueue,
    private readonly fileStore: IImportFileStore
  ) {}

  async start(filename: string, fileBuffer: Buffer): Promise<ImportJob> {
    const job = await this.importJobRepository.create(filename);
    try {
      const fileStoreId = await this.fileStore.save(fileBuffer);
      try {
        await this.jobQueue.send(IMPORT_QUEUE_NAME, {
          jobId: job.id,
          fileStoreId,
        } satisfies ImportJobPayload);
      } catch (err) {
        await this.fileStore.delete(fileStoreId).catch(() => {});
        throw err;
      }
    } catch (err) {
      await this.importJobRepository.fail(job.id).catch(() => {});
      throw err;
    }
    return job;
  }

  async process(jobId: string, fileStoreId: string): Promise<void> {
    const fileBuffer = await this.fileStore.load(fileStoreId);
    const rows = CsvParser.parse(fileBuffer);
    const errors: ImportError[] = [];
    let importedRows = 0;

    for (let i = 0; i < rows.length; i++) {
      const rowNumber = i + 2;
      const validation = CsvValidator.validate(rows[i], rowNumber);

      if (!validation.valid) {
        errors.push(...validation.errors);
        continue;
      }

      try {
        await this.productRepository.upsertBySku(validation.data);
        importedRows++;
      } catch (err: unknown) {
        const isDataError =
          err instanceof Error &&
          (err.message.includes('violates') || err.message.includes('invalid input'));
        if (isDataError) {
          errors.push({ rowNumber, field: null, rawValue: null, message: 'Failed to persist row' });
        } else {
          throw err;
        }
      }
    }

    await this.importJobRepository.complete(jobId, rows.length, importedRows, errors.length, errors);
    await this.fileStore.delete(fileStoreId).catch(() => {});
  }
}
