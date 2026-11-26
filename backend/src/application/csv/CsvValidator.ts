import { CreateProductInput } from '../../domain/entities/Product';
import { ImportError } from '../../domain/entities/ImportJob';
import { ParsedRow } from './CsvParser';

export type ValidationResult =
  | { valid: true; errors: []; data: CreateProductInput }
  | { valid: false; errors: ImportError[]; data?: never };

export class CsvValidator {
  static validate(row: ParsedRow, rowNumber: number): ValidationResult {
    const errors: ImportError[] = [];

    const name = row.name?.trim() ?? '';
    if (!name) {
      errors.push({ rowNumber, field: 'name', rawValue: row.name ?? '', message: 'Name is required' });
    }

    const sku = row.sku?.trim() ?? '';
    if (!sku) {
      errors.push({ rowNumber, field: 'sku', rawValue: row.sku ?? '', message: 'SKU is required' });
    }

    const rawPrice = row.price?.trim() ?? '';
    const normalizedPrice = rawPrice.replace(/^\$/, '');
    const price = parseFloat(normalizedPrice);
    if (isNaN(price) || price < 0) {
      errors.push({
        rowNumber,
        field: 'price',
        rawValue: rawPrice,
        message: `Invalid price: "${rawPrice}" — must be a non-negative number`,
      });
    }

    const rawStock = row.stock?.trim() ?? '';
    const stock = parseInt(rawStock, 10);
    if (isNaN(stock)) {
      errors.push({ rowNumber, field: 'stock', rawValue: rawStock, message: 'Stock must be an integer' });
    } else if (stock < 0) {
      errors.push({
        rowNumber,
        field: 'stock',
        rawValue: rawStock,
        message: `Negative stock (${stock}) is not allowed`,
      });
    }

    const rawWeight = row.weight_kg?.trim() ?? '';
    let weightKg: number | undefined;
    if (rawWeight !== '') {
      weightKg = parseFloat(rawWeight);
      if (isNaN(weightKg) || weightKg < 0) {
        errors.push({
          rowNumber,
          field: 'weight_kg',
          rawValue: rawWeight,
          message: 'weight_kg must be a non-negative decimal',
        });
        weightKg = undefined;
      }
    }

    if (errors.length > 0) {
      return { valid: false, errors };
    }

    return {
      valid: true,
      errors: [],
      data: {
        name,
        sku,
        description: row.description?.trim() || undefined,
        category: row.category?.trim() || undefined,
        price,
        stock,
        weightKg,
      },
    };
  }
}
