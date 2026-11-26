import { IProductRepository } from '../../domain/repositories/IProductRepository';
import { IImportJobRepository } from '../../domain/repositories/IImportJobRepository';
import { ImportError, ImportJob } from '../../domain/entities/ImportJob';
import { CsvParser } from '../../infrastructure/csv/CsvParser';
import { CsvValidator } from '../../infrastructure/csv/CsvValidator';

export class ImportProducts {
  constructor(
    private readonly productRepository: IProductRepository,
    private readonly importJobRepository: IImportJobRepository
  ) {}

  async execute(filename: string, fileBuffer: Buffer): Promise<ImportJob> {
    const job = await this.importJobRepository.create(filename);
    const rows = await CsvParser.parse(fileBuffer);
    const errors: ImportError[] = [];
    let importedRows = 0;

    for (let i = 0; i < rows.length; i++) {
      const rowNumber = i + 2;
      const row = rows[i];
      const validation = CsvValidator.validate(row, rowNumber);

      if (!validation.valid) {
        errors.push(...validation.errors);
        continue;
      }

      try {
        await this.productRepository.upsertBySku(validation.data!);
        importedRows++;
      } catch {
        errors.push({
          rowNumber,
          field: null,
          rawValue: null,
          message: 'Failed to persist row',
        });
      }
    }

    return this.importJobRepository.complete(job.id, importedRows, errors.length, errors);
  }
}
