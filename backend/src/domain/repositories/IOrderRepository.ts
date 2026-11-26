import { Order } from '../entities/Order';

export interface IOrderRepository {
  findById(id: string): Promise<Order | null>;
  create(items: Array<{ productId: string; quantity: number }>): Promise<Order>;
  confirmOrder(id: string): Promise<void>;
  cancelOrder(id: string): Promise<void>;
}
