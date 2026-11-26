import { z } from 'zod';
import { IOrderRepository } from '../../domain/repositories/IOrderRepository';
import { IPaymentService } from '../../domain/services/IPaymentService';
import { IAuditLogRepository } from '../../domain/repositories/IAuditLogRepository';
import { Order } from '../../domain/entities/Order';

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
    private readonly paymentService: IPaymentService,
    private readonly auditLog: IAuditLogRepository
  ) {}

  async execute(input: CreateOrderInput): Promise<Order> {
    const order = await this.orderRepository.create(input.items);

    const { success } = await this.paymentService.charge(order.total);

    if (success) {
      await this.orderRepository.confirmOrder(order.id);
    } else {
      await this.orderRepository.cancelOrder(order.id);
    }

    const status = success ? 'confirmed' : 'cancelled';
    const paymentStatus = success ? 'paid' : 'failed';

    await this.auditLog.log('order', order.id, 'create', { total: order.total, status, paymentStatus });

    return { ...order, status, paymentStatus };
  }
}
