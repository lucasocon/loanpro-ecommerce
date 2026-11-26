import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CreateOrder } from './CreateOrder';
import { IOrderRepository } from '../../domain/repositories/IOrderRepository';
import { IPaymentService } from '../../domain/services/IPaymentService';
import { IAuditLogRepository } from '../../domain/repositories/IAuditLogRepository';
import { Order } from '../../domain/entities/Order';

const mockPendingOrder: Order = {
  id: 'order-1',
  status: 'pending',
  total: 20,
  paymentStatus: 'pending',
  items: [{ id: 'item-1', orderId: 'order-1', productId: 'prod-1', productName: 'Test', quantity: 2, priceAtPurchase: 10 }],
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockOrderRepo: IOrderRepository = {
  findById: vi.fn(),
  create: vi.fn(),
  confirmOrder: vi.fn(),
  cancelOrder: vi.fn(),
};

const mockPaymentService: IPaymentService = {
  charge: vi.fn(),
};

const mockAuditLog: IAuditLogRepository = {
  log: vi.fn(),
};

describe('CreateOrder', () => {
  beforeEach(() => vi.clearAllMocks());

  it('confirms order when payment succeeds', async () => {
    vi.mocked(mockOrderRepo.create).mockResolvedValue(mockPendingOrder);
    vi.mocked(mockPaymentService.charge).mockResolvedValue({ success: true });
    vi.mocked(mockOrderRepo.confirmOrder).mockResolvedValue(undefined);

    const useCase = new CreateOrder(mockOrderRepo, mockPaymentService, mockAuditLog);
    const result = await useCase.execute({ items: [{ productId: 'prod-1', quantity: 2 }] });

    expect(mockOrderRepo.create).toHaveBeenCalledWith([{ productId: 'prod-1', quantity: 2 }]);
    expect(mockPaymentService.charge).toHaveBeenCalledWith(20);
    expect(mockOrderRepo.confirmOrder).toHaveBeenCalledWith('order-1');
    expect(mockOrderRepo.cancelOrder).not.toHaveBeenCalled();
    expect(result.status).toBe('confirmed');
    expect(result.paymentStatus).toBe('paid');
  });

  it('cancels order and restores stock when payment fails', async () => {
    vi.mocked(mockOrderRepo.create).mockResolvedValue(mockPendingOrder);
    vi.mocked(mockPaymentService.charge).mockResolvedValue({ success: false });
    vi.mocked(mockOrderRepo.cancelOrder).mockResolvedValue(undefined);

    const useCase = new CreateOrder(mockOrderRepo, mockPaymentService, mockAuditLog);
    const result = await useCase.execute({ items: [{ productId: 'prod-1', quantity: 2 }] });

    expect(mockOrderRepo.cancelOrder).toHaveBeenCalledWith('order-1');
    expect(mockOrderRepo.confirmOrder).not.toHaveBeenCalled();
    expect(result.status).toBe('cancelled');
    expect(result.paymentStatus).toBe('failed');
  });

  it('propagates errors from repository create without charging payment', async () => {
    vi.mocked(mockOrderRepo.create).mockRejectedValue(new Error('Insufficient stock'));

    const useCase = new CreateOrder(mockOrderRepo, mockPaymentService, mockAuditLog);
    await expect(
      useCase.execute({ items: [{ productId: 'prod-1', quantity: 100 }] })
    ).rejects.toThrow('Insufficient stock');

    expect(mockPaymentService.charge).not.toHaveBeenCalled();
    expect(mockOrderRepo.confirmOrder).not.toHaveBeenCalled();
    expect(mockOrderRepo.cancelOrder).not.toHaveBeenCalled();
  });
});
