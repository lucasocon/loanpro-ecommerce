import { CreateOrderInput, Order } from '../entities/Order';

export interface IOrderRepository {
  findById(id: string): Promise<Order | null>;
  create(input: CreateOrderInput): Promise<Order>;
}
