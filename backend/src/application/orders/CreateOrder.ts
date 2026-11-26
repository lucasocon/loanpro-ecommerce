import { z } from 'zod';
import { IOrderRepository } from '../../domain/repositories/IOrderRepository';
import { IProductRepository } from '../../domain/repositories/IProductRepository';
import { IPaymentService } from '../../domain/repositories/IPaymentService';
import { IAuditLogRepository } from '../../domain/repositories/IAuditLogRepository';
import { Order } from '../../domain/entities/Order';
import { NotFoundError, InsufficientStockError } from '../../domain/errors/DomainError';

export const CreateOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1, 'Order must have at least one item'),
});

export type CreateOrderInput = z.infer<typeof CreateOrderSchema>;

export class CreateOrder {
  constructor(
    private readonly orderRepository: IOrderRepository,
    private readonly productRepository: IProductRepository,
    private readonly paymentService: IPaymentService,
    private readonly auditLog: IAuditLogRepository
  ) {}

  async execute(input: CreateOrderInput): Promise<Order> {
    const resolvedItems: Array<{
      productId: string;
      productName: string;
      quantity: number;
      priceAtPurchase: number;
    }> = [];

    for (const item of input.items) {
      const product = await this.productRepository.findById(item.productId);
      if (!product) throw new NotFoundError('Product', item.productId);
      if (product.stock < item.quantity) {
        throw new InsufficientStockError(item.productId, item.quantity, product.stock);
      }
      resolvedItems.push({
        productId: item.productId,
        productName: product.name,
        quantity: item.quantity,
        priceAtPurchase: product.price,
      });
    }

    const total = resolvedItems.reduce((sum, i) => sum + i.priceAtPurchase * i.quantity, 0);
    const { success } = await this.paymentService.charge(total);

    const order = await this.orderRepository.create({
      items: resolvedItems,
      total,
      status: success ? 'confirmed' : 'cancelled',
      paymentStatus: success ? 'paid' : 'failed',
    });
    await this.auditLog.log('order', order.id, 'create', { total: order.total, status: order.status, paymentStatus: order.paymentStatus });
    return order;
  }
}
