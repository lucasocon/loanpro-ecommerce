import { FastifyInstance, FastifyPluginOptions } from 'fastify';
import { z } from 'zod';
import { IOrderRepository } from '../../../domain/repositories/IOrderRepository';
import { IProductRepository } from '../../../domain/repositories/IProductRepository';
import { CreateOrder } from '../../../application/orders/CreateOrder';

interface OrderRoutesOptions extends FastifyPluginOptions {
  orderRepo: IOrderRepository;
  productRepo: IProductRepository;
}

const CreateOrderSchema = z.object({
  items: z
    .array(
      z.object({
        productId: z.string().uuid(),
        quantity: z.number().int().positive(),
      })
    )
    .min(1, 'Order must have at least one item'),
});

export async function orderRoutes(app: FastifyInstance, opts: OrderRoutesOptions) {
  const { orderRepo, productRepo } = opts;

  app.post('/', async (request, reply) => {
    const parsed = CreateOrderSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Validation error', details: parsed.error.flatten() });
    }
    const useCase = new CreateOrder(orderRepo, productRepo);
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
