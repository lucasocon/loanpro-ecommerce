import { IOrderRepository } from '../../domain/repositories/IOrderRepository';
import { IProductRepository } from '../../domain/repositories/IProductRepository';
import { Order, CreateOrderInput } from '../../domain/entities/Order';
import { NotFoundError, InsufficientStockError } from '../../domain/errors/DomainError';

export class CreateOrder {
  constructor(
    private readonly orderRepository: IOrderRepository,
    private readonly productRepository: IProductRepository
  ) {}

  async execute(input: CreateOrderInput): Promise<Order> {
    for (const item of input.items) {
      const product = await this.productRepository.findById(item.productId);
      if (!product) {
        throw new NotFoundError('Product', item.productId);
      }
      if (product.stock < item.quantity) {
        throw new InsufficientStockError(item.productId, item.quantity, product.stock);
      }
    }
    return this.orderRepository.create(input);
  }
}
