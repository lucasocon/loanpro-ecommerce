import { parse } from 'csv-parse/sync';

export interface ParsedRow {
  name: string;
  sku: string;
  description: string;
  category: string;
  price: string;
  stock: string;
  weight_kg: string;
}

export class CsvParser {
  static parse(buffer: Buffer): ParsedRow[] {
    const records = parse(buffer, {
      columns: true,
      skip_empty_lines: true,
      trim: true,
      relax_column_count: true,
    }) as ParsedRow[];

    return records.filter((row) => {
      const values = Object.values(row);
      return values.some((v) => v !== '' && v !== null && v !== undefined);
    });
  }
}
