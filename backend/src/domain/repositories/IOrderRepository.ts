import { Order } from '../entities/Order';

export interface OrderItemData {
  productId: string;
  productName: string;
  quantity: number;
  priceAtPurchase: number;
}

export interface CreateOrderData {
  items: OrderItemData[];
  total: number;
  status: 'confirmed' | 'cancelled';
  paymentStatus: 'paid' | 'failed';
}

export interface IOrderRepository {
  findById(id: string): Promise<Order | null>;
  create(data: CreateOrderData): Promise<Order>;
}
