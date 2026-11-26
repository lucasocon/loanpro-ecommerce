import { IProductRepository } from '../../domain/repositories/IProductRepository';
import { IImportJobRepository } from '../../domain/repositories/IImportJobRepository';
import { ImportError, ImportJob } from '../../domain/entities/ImportJob';
import { CsvParser } from '../../infrastructure/csv/CsvParser';
import { CsvValidator } from '../../infrastructure/csv/CsvValidator';

export const IMPORT_QUEUE_NAME = 'import-products';

export interface ImportJobPayload {
  jobId: string;
  fileBuffer: number[];
}

export class ImportProducts {
  constructor(
    private readonly productRepository: IProductRepository,
    private readonly importJobRepository: IImportJobRepository
  ) {}

  async start(filename: string, fileBuffer: Buffer): Promise<ImportJob> {
    const job = await this.importJobRepository.create(filename);

    const { getJobQueue } = await import('../../infrastructure/queue/JobQueue');
    const queue = await getJobQueue();
    await queue.send(IMPORT_QUEUE_NAME, {
      jobId: job.id,
      fileBuffer: Array.from(fileBuffer),
    } satisfies ImportJobPayload);

    return job;
  }

  async process(jobId: string, fileBuffer: Buffer): Promise<void> {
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
        await this.productRepository.upsertBySku(validation.data!);
        importedRows++;
      } catch {
        errors.push({ rowNumber, field: null, rawValue: null, message: 'Failed to persist row' });
      }
    }

    await this.importJobRepository.complete(jobId, rows.length, importedRows, errors.length, errors);
  }
}
