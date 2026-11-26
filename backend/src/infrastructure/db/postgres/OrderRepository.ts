import { Pool } from 'pg';
import { v4 as uuidv4 } from 'uuid';
import { Order, CreateOrderInput } from '../../../domain/entities/Order';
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
    const orderResult = await this.pool.query('SELECT * FROM orders WHERE id = $1', [id]);
    if (!orderResult.rows[0]) return null;
    const itemsResult = await this.pool.query('SELECT * FROM order_items WHERE order_id = $1', [id]);
    return mapOrder(orderResult.rows[0], itemsResult.rows);
  }

  async create(input: CreateOrderInput): Promise<Order> {
    const client = await this.pool.connect();
    try {
      await client.query('BEGIN');

      const resolvedItems: Array<{
        productId: string;
        productName: string;
        quantity: number;
        price: number;
      }> = [];

      for (const item of input.items) {
        const result = await client.query(
          'SELECT id, name, price, stock FROM products WHERE id = $1 FOR UPDATE',
          [item.productId]
        );

        if (!result.rows[0]) {
          throw new NotFoundError('Product', item.productId);
        }

        const product = result.rows[0];
        const stock = parseInt(product.stock, 10);

        if (stock < item.quantity) {
          throw new InsufficientStockError(item.productId, item.quantity, stock);
        }

        await client.query(
          'UPDATE products SET stock = stock - $1, updated_at = NOW() WHERE id = $2',
          [item.quantity, item.productId]
        );

        resolvedItems.push({
          productId: item.productId,
          productName: product.name,
          quantity: item.quantity,
          price: parseFloat(product.price),
        });
      }

      const total = resolvedItems.reduce((sum, i) => sum + i.price * i.quantity, 0);

      const paymentSuccess = await this.fakePayment(total);
      const paymentStatus = paymentSuccess ? 'paid' : 'failed';
      const orderStatus = paymentSuccess ? 'confirmed' : 'cancelled';

      if (!paymentSuccess) {
        for (const item of resolvedItems) {
          await client.query(
            'UPDATE products SET stock = stock + $1, updated_at = NOW() WHERE id = $2',
            [item.quantity, item.productId]
          );
        }
      }

      const orderId = uuidv4();
      const orderResult = await client.query(
        `INSERT INTO orders (id, status, total, payment_status)
         VALUES ($1, $2, $3, $4) RETURNING *`,
        [orderId, orderStatus, total.toFixed(2), paymentStatus]
      );

      const itemRows: Record<string, unknown>[] = [];
      for (const item of resolvedItems) {
        const itemId = uuidv4();
        const itemResult = await client.query(
          `INSERT INTO order_items (id, order_id, product_id, product_name, quantity, price_at_purchase)
           VALUES ($1, $2, $3, $4, $5, $6) RETURNING *`,
          [itemId, orderId, item.productId, item.productName, item.quantity, item.price]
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

  private async fakePayment(total: number): Promise<boolean> {
    await new Promise((resolve) => setTimeout(resolve, 100));
    return total >= 0;
  }
}
