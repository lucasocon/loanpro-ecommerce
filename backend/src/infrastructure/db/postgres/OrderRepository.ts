import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { Order } from '../../../domain/entities/Order';
import { IOrderRepository } from '../../../domain/repositories/IOrderRepository';
import { InsufficientStockError, NotFoundError } from '../../../domain/errors/DomainError';

function mapOrder(orderRow: Record<string, unknown>, items: Record<string, unknown>[]): Order {
  return {
    id: orderRow.id as string,
    status: orderRow.status as Order['status'],
    total: parseFloat(orderRow.total as string),
    paymentStatus: orderRow.payment_status as Order['paymentStatus'],
    items: items.map((item) => ({
      id: item.id as string,
      orderId: item.order_id as string,
      productId: item.product_id as string,
      productName: item.product_name as string,
      quantity: parseInt(item.quantity as string, 10),
      priceAtPurchase: parseFloat(item.price_at_purchase as string),
    })),
    createdAt: new Date(orderRow.created_at as string),
    updatedAt: new Date(orderRow.updated_at as string),
  };
}

export class PostgresOrderRepository implements IOrderRepository {
  constructor(private readonly pool: Pool) {}

  async findById(id: string): Promise<Order | null> {
    const result = await this.pool.query(
      `SELECT
         o.id, o.status, o.total, o.payment_status, o.created_at, o.updated_at,
         i.id AS item_id, i.order_id, i.product_id, i.product_name, i.quantity, i.price_at_purchase
       FROM orders o
       LEFT JOIN order_items i ON i.order_id = o.id
       WHERE o.id = $1`,
      [id]
    );

    if (result.rows.length === 0) return null;

    const first = result.rows[0];
    return {
      id: first.id as string,
      status: first.status as Order['status'],
      total: parseFloat(first.total as string),
      paymentStatus: first.payment_status as Order['paymentStatus'],
      createdAt: new Date(first.created_at as string),
      updatedAt: new Date(first.updated_at as string),
      items: result.rows
        .filter((row) => row.item_id !== null)
        .map((row) => ({
          id: row.item_id as string,
          orderId: row.order_id as string,
          productId: row.product_id as string,
          productName: row.product_name as string,
          quantity: parseInt(row.quantity as string, 10),
          priceAtPurchase: parseFloat(row.price_at_purchase as string),
        })),
    };
  }

  async create(items: Array<{ productId: string; quantity: number }>): Promise<Order> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const resolvedItems: Array<{
        productId: string;
        productName: string;
        quantity: number;
        price: number;
      }> = [];

      for (const item of items) {
        const result = await client.query(
          'SELECT id, name, price, stock FROM products WHERE id = $1 AND deleted_at IS NULL FOR UPDATE',
          [item.productId]
        );
        if (!result.rows[0]) {
          throw new NotFoundError('Product', item.productId);
        }
        const stock = parseInt(result.rows[0].stock, 10);
        if (stock < item.quantity) {
          throw new InsufficientStockError(item.productId, item.quantity, stock);
        }
        await client.query(
          'UPDATE products SET stock = stock - $1, updated_at = NOW() WHERE id = $2',
          [item.quantity, item.productId]
        );
        resolvedItems.push({
          productId: item.productId,
          productName: result.rows[0].name as string,
          quantity: item.quantity,
          price: parseFloat(result.rows[0].price),
        });
      }

      const total = resolvedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);
      const orderId = uuidv4();

      const orderResult = await client.query(
        `INSERT INTO orders (id, status, total, payment_status)
         VALUES ($1, 'pending', $2, 'pending') RETURNING *`,
        [orderId, total.toFixed(2)]
      );

      const itemRows: Record<string, unknown>[] = [];
      for (const item of resolvedItems) {
        const itemResult = await client.query(
          `INSERT INTO order_items (id, order_id, product_id, product_name, quantity, price_at_purchase)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
          [uuidv4(), orderId, item.productId, item.productName, item.quantity, item.price]
        );
        itemRows.push(itemResult.rows[0]);
      }

      await client.query('COMMIT');
      return mapOrder(orderResult.rows[0], itemRows);
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }

  async confirmOrder(id: string): Promise<void> {
    const result = await this.pool.query(
      `UPDATE orders SET status = 'confirmed', payment_status = 'paid', updated_at = NOW() WHERE id = $1`,
      [id]
    );
    if (result.rowCount === 0) {
      throw new NotFoundError('Order', id);
    }
  }

  async cancelOrder(id: string): Promise<void> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');
      const itemsResult = await client.query(
        'SELECT product_id, quantity FROM order_items WHERE order_id = $1',
        [id]
      );
      for (const row of itemsResult.rows) {
        await client.query(
          'UPDATE products SET stock = stock + $1, updated_at = NOW() WHERE id = $2',
          [parseInt(row.quantity, 10), row.product_id]
        );
      }
      const result = await client.query(
        `UPDATE orders SET status = 'cancelled', payment_status = 'failed', updated_at = NOW() WHERE id = $1`,
        [id]
      );
      if (result.rowCount === 0) {
        throw new NotFoundError('Order', id);
      }
      await client.query('COMMIT');
    } catch (err) {
      await client.query('ROLLBACK');
      throw err;
    } finally {
      client.release();
    }
  }
}
