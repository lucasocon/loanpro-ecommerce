import { Order } from '../entities/Order';

export interface IOrderRepository {
  findById(id: string): Promise<Order | null>;
  create(items: Array<{ productId: string; quantity: number }>): Promise<Order>;
  updateStatus(id: string, status: 'confirmed' | 'cancelled', paymentStatus: 'paid' | 'failed'): Promise<void>;
}
