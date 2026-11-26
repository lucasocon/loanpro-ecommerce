import { FastifyInstance, FastifyPluginOptions } from 'fastify';
import { IOrderRepository } from '../../../domain/repositories/IOrderRepository';
import { IProductRepository } from '../../../domain/repositories/IProductRepository';
import { IPaymentService } from '../../../domain/repositories/IPaymentService';
import { IAuditLogRepository } from '../../../domain/repositories/IAuditLogRepository';
import { CreateOrder, CreateOrderSchema } from '../../../application/orders/CreateOrder';

interface OrderRoutesOptions extends FastifyPluginOptions {
  orderRepo: IOrderRepository;
  productRepo: IProductRepository;
  paymentService: IPaymentService;
  auditLog: IAuditLogRepository;
}

export async function orderRoutes(app: FastifyInstance, opts: OrderRoutesOptions) {
  const { orderRepo, productRepo, paymentService, auditLog } = opts;

  app.post('/', async (request, reply) => {
    const parsed = CreateOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Validation error', details: parsed.error.flatten() });
    }
    const useCase = new CreateOrder(orderRepo, productRepo, paymentService, auditLog);
    const order = await useCase.execute(parsed.data);
    return reply.status(201).send(order);
  });

  app.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const order = await orderRepo.findById(id);
    if (!order) {
      return reply.status(404).send({ error: `Order "${id}" not found` });
    }
    return reply.send(order);
  });
}
