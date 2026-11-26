import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { Product, CreateProductInput, UpdateProductInput } from '../../../domain/entities/Product';
import {
  IProductRepository,
  PaginatedProducts,
  ProductSearchParams,
} from '../../../domain/repositories/IProductRepository';
import { NotFoundError } from '../../../domain/errors/DomainError';

function mapRow(row: Record<string, unknown>): Product {
  return {
    id: row.id as string,
    name: row.name as string,
    sku: row.sku as string,
    description: (row.description as string) ?? null,
    category: (row.category as string) ?? null,
    price: parseFloat(row.price as string),
    stock: parseInt(row.stock as string, 10),
    weightKg: row.weight_kg != null ? parseFloat(row.weight_kg as string) : null,
    createdAt: new Date(row.created_at as string),
    updatedAt: new Date(row.updated_at as string),
  };
}

export class PostgresProductRepository implements IProductRepository {
  constructor(private readonly pool: Pool) {}

  async findById(id: string): Promise<Product | null> {
    const result = await this.pool.query('SELECT * FROM products WHERE id = $1 AND deleted_at IS NULL', [id]);
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async findBySku(sku: string): Promise<Product | null> {
    const result = await this.pool.query('SELECT * FROM products WHERE sku = $1 AND deleted_at IS NULL', [sku]);
    return result.rows[0] ? mapRow(result.rows[0]) : null;
  }

  async search(params: ProductSearchParams): Promise<PaginatedProducts> {
    const { query, category, minPrice, maxPrice, page = 1, limit = 20 } = params;
    const offset = (page - 1) * limit;
    const conditions: string[] = ['deleted_at IS NULL'];
    const values: unknown[] = [];
    let idx = 1;

    if (query) {
      conditions.push(`search_vector @@ plainto_tsquery('english', $${idx})`);
      values.push(query);
      idx++;
    }
    if (category) {
      conditions.push(`category ILIKE $${idx}`);
      values.push(`%${category}%`);
      idx++;
    }
    if (minPrice !== undefined) {
      conditions.push(`price >= $${idx}`);
      values.push(minPrice);
      idx++;
    }
    if (maxPrice !== undefined) {
      conditions.push(`price <= $${idx}`);
      values.push(maxPrice);
      idx++;
    }

    const where = `WHERE ${conditions.join(' AND ')}`;
    const orderBy = query
      ? `ORDER BY ts_rank(search_vector, plainto_tsquery('english', $1)) DESC`
      : 'ORDER BY created_at DESC';

    const [countResult, dataResult] = await Promise.all([
      this.pool.query(`SELECT COUNT(*) FROM products ${where}`, values),
      this.pool.query(
        `SELECT * FROM products ${where} ${orderBy} LIMIT $${idx} OFFSET $${idx + 1}`,
        [...values, limit, offset]
      ),
    ]);
    const total = parseInt(countResult.rows[0].count, 10);

    return {
      items: dataResult.rows.map(mapRow),
      total,
      page,
      limit,
    };
  }

  async create(input: CreateProductInput): Promise<Product> {
    const id = uuidv4();
    const result = await this.pool.query(
      `INSERT INTO products (id, name, sku, description, category, price, stock, weight_kg)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       RETURNING *`,
      [id, input.name, input.sku, input.description ?? null, input.category ?? null, input.price, input.stock, input.weightKg ?? null]
    );
    return mapRow(result.rows[0]);
  }

  async update(id: string, input: UpdateProductInput): Promise<Product> {
    const fields: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (input.name !== undefined) { fields.push(`name = $${idx++}`); values.push(input.name); }
    if (input.description !== undefined) { fields.push(`description = $${idx++}`); values.push(input.description); }
    if (input.category !== undefined) { fields.push(`category = $${idx++}`); values.push(input.category); }
    if (input.price !== undefined) { fields.push(`price = $${idx++}`); values.push(input.price); }
    if (input.stock !== undefined) { fields.push(`stock = $${idx++}`); values.push(input.stock); }
    if (input.weightKg !== undefined) { fields.push(`weight_kg = $${idx++}`); values.push(input.weightKg); }

    fields.push(`updated_at = NOW()`);
    values.push(id);

    const result = await this.pool.query(
      `UPDATE products SET ${fields.join(', ')} WHERE id = $${idx} AND deleted_at IS NULL RETURNING *`,
      values
    );
    if (!result.rows[0]) {
      throw new NotFoundError('Product', id);
    }
    return mapRow(result.rows[0]);
  }

  async delete(id: string): Promise<void> {
    const result = await this.pool.query(
      'UPDATE products SET deleted_at = NOW(), updated_at = NOW() WHERE id = $1 AND deleted_at IS NULL',
      [id]
    );
    if (result.rowCount === 0) {
      throw new NotFoundError('Product', id);
    }
  }

  async upsertBySku(input: CreateProductInput): Promise<{ product: Product; wasCreated: boolean }> {
    const id = uuidv4();
    const result = await this.pool.query(
      `INSERT INTO products (id, name, sku, description, category, price, stock, weight_kg)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
       ON CONFLICT (sku) DO UPDATE SET
         name = EXCLUDED.name,
         description = EXCLUDED.description,
         category = EXCLUDED.category,
         price = EXCLUDED.price,
         stock = EXCLUDED.stock,
         weight_kg = EXCLUDED.weight_kg,
         deleted_at = NULL,
         updated_at = NOW()
       RETURNING *, (xmax = 0) AS was_created`,
      [id, input.name, input.sku, input.description ?? null, input.category ?? null, input.price, input.stock, input.weightKg ?? null]
    );
    const row = result.rows[0];
    return { product: mapRow(row), wasCreated: row.was_created as boolean };
  }
}
