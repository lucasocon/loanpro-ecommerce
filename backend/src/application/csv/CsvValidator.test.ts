import { describe, it, expect } from 'vitest';
import { CsvValidator, ValidationResult } from './CsvValidator';

function assertValid(r: ValidationResult): asserts r is Extract<ValidationResult, { valid: true }> {
  if (!r.valid) throw new Error('Expected valid result');
}

const validRow = {
  name: 'Running Shoes',
  sku: 'RS-001',
  description: 'Lightweight running shoes',
  category: 'Footwear',
  price: '89.99',
  stock: '150',
  weight_kg: '0.35',
};

describe('CsvValidator', () => {
  describe('valid rows', () => {
    it('accepts a well-formed row', () => {
      const result = CsvValidator.validate(validRow, 2);
      expect(result.valid).toBe(true);
      expect(result.data).toMatchObject({
        name: 'Running Shoes',
        sku: 'RS-001',
        price: 89.99,
        stock: 150,
        weightKg: 0.35,
      });
    });

    it('accepts price with leading dollar sign', () => {
      const result = CsvValidator.validate({ ...validRow, price: '$29.99' }, 4);
      assertValid(result);
      expect(result.data.price).toBe(29.99);
    });

    it('accepts zero price', () => {
      const result = CsvValidator.validate({ ...validRow, price: '0.00' }, 47);
      assertValid(result);
      expect(result.data.price).toBe(0);
    });

    it('accepts missing weight_kg as optional', () => {
      const result = CsvValidator.validate({ ...validRow, weight_kg: '' }, 50);
      assertValid(result);
      expect(result.data.weightKg).toBeUndefined();
    });

    it('accepts xss payload in name — stored as plain text, escaped on render', () => {
      const xssName = "<script>alert('xss')</script>";
      const result = CsvValidator.validate({ ...validRow, name: xssName }, 20);
      assertValid(result);
      expect(result.data.name).toBe(xssName);
    });

    it('accepts sql injection in name — parameterized queries prevent exploitation', () => {
      const injectionName = "Robert'); DROP TABLE products;--";
      const result = CsvValidator.validate({ ...validRow, name: injectionName }, 29);
      assertValid(result);
      expect(result.data.name).toBe(injectionName);
    });

    it('accepts comma in name via proper csv quoting', () => {
      const result = CsvValidator.validate({ ...validRow, name: 'Comma, In Name' }, 53);
      assertValid(result);
      expect(result.data.name).toBe('Comma, In Name');
    });
  });

  describe('price validation', () => {
    it('rejects non-numeric price', () => {
      const result = CsvValidator.validate({ ...validRow, price: 'free' }, 7);
      expect(result.valid).toBe(false);
      const err = result.errors.find((e) => e.field === 'price');
      expect(err).toBeDefined();
      expect(err?.rawValue).toBe('free');
      expect(err?.rowNumber).toBe(7);
    });

    it('rejects negative price', () => {
      const result = CsvValidator.validate({ ...validRow, price: '-10' }, 2);
      expect(result.valid).toBe(false);
      expect(result.errors.find((e) => e.field === 'price')).toBeDefined();
    });
  });

  describe('stock validation', () => {
    it('rejects negative stock', () => {
      const result = CsvValidator.validate({ ...validRow, stock: '-5' }, 16);
      expect(result.valid).toBe(false);
      const err = result.errors.find((e) => e.field === 'stock');
      expect(err).toBeDefined();
      expect(err?.rawValue).toBe('-5');
    });

    it('rejects non-integer stock', () => {
      const result = CsvValidator.validate({ ...validRow, stock: 'many' }, 2);
      expect(result.valid).toBe(false);
      expect(result.errors.find((e) => e.field === 'stock')).toBeDefined();
    });
  });

  describe('name validation', () => {
    it('rejects empty name', () => {
      const result = CsvValidator.validate({ ...validRow, name: '' }, 25);
      expect(result.valid).toBe(false);
      expect(result.errors.find((e) => e.field === 'name')).toBeDefined();
    });

    it('rejects whitespace-only name', () => {
      const result = CsvValidator.validate({ ...validRow, name: '     ' }, 41);
      expect(result.valid).toBe(false);
      expect(result.errors.find((e) => e.field === 'name')).toBeDefined();
    });
  });

  describe('sku validation', () => {
    it('rejects empty sku', () => {
      const result = CsvValidator.validate({ ...validRow, sku: '' }, 25);
      expect(result.valid).toBe(false);
      expect(result.errors.find((e) => e.field === 'sku')).toBeDefined();
    });
  });

  describe('error accumulation', () => {
    it('accumulates multiple errors from the same row', () => {
      const result = CsvValidator.validate(
        { ...validRow, name: '', price: 'free', stock: '-5' },
        99
      );
      expect(result.valid).toBe(false);
      expect(result.errors.length).toBeGreaterThanOrEqual(3);
      expect(result.errors.every((e) => e.rowNumber === 99)).toBe(true);
    });
  });
});
