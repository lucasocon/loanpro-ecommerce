import { Order } from '../entities/Order';

export interface OrderItemRequest {
  productId: string;
  quantity: number;
}

export interface IOrderRepository {
  findById(id: string): Promise<Order | null>;
  create(items: OrderItemRequest[]): Promise<Order>;
  confirmOrder(id: string): Promise<void>;
  cancelOrder(id: string): Promise<void>;
}
