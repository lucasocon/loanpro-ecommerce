import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CreateOrder } from './CreateOrder';
import { IOrderRepository } from '../../domain/repositories/IOrderRepository';
import { IProductRepository } from '../../domain/repositories/IProductRepository';
import { IPaymentService } from '../../domain/repositories/IPaymentService';
import { IAuditLogRepository } from '../../domain/repositories/IAuditLogRepository';
import { Product } from '../../domain/entities/Product';
import { Order } from '../../domain/entities/Order';
import { NotFoundError, InsufficientStockError } from '../../domain/errors/DomainError';

const makeProduct = (overrides: Partial<Product> = {}): Product => ({
  id: 'prod-1',
  name: 'Test Product',
  sku: 'T-001',
  description: null,
  category: null,
  price: 10,
  stock: 5,
  weightKg: null,
  createdAt: new Date(),
  updatedAt: new Date(),
  ...overrides,
});

const mockOrder: Order = {
  id: 'order-1',
  status: 'confirmed',
  total: 20,
  paymentStatus: 'paid',
  items: [],
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockProductRepo: IProductRepository = {
  findById: vi.fn(),
  findBySku: vi.fn(),
  search: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  upsertBySku: vi.fn(),
};

const mockOrderRepo: IOrderRepository = {
  findById: vi.fn(),
  create: vi.fn(),
};

const mockPaymentService: IPaymentService = {
  charge: vi.fn(),
};

const mockAuditLog: IAuditLogRepository = {
  log: vi.fn(),
};

describe('CreateOrder', () => {
  beforeEach(() => vi.clearAllMocks());

  it('creates a confirmed order when stock is sufficient and payment succeeds', async () => {
    vi.mocked(mockProductRepo.findById).mockResolvedValue(makeProduct({ stock: 10 }));
    vi.mocked(mockPaymentService.charge).mockResolvedValue({ success: true });
    vi.mocked(mockOrderRepo.create).mockResolvedValue(mockOrder);

    const useCase = new CreateOrder(mockOrderRepo, mockProductRepo, mockPaymentService, mockAuditLog);
    const result = await useCase.execute({
      items: [{ productId: 'prod-1', quantity: 2 }],
    });

    expect(result).toEqual(mockOrder);
    expect(mockPaymentService.charge).toHaveBeenCalledWith(20);
    expect(mockOrderRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'confirmed', paymentStatus: 'paid', total: 20 })
    );
  });

  it('creates a cancelled order when payment fails', async () => {
    vi.mocked(mockProductRepo.findById).mockResolvedValue(makeProduct({ stock: 10, price: 50 }));
    vi.mocked(mockPaymentService.charge).mockResolvedValue({ success: false });
    vi.mocked(mockOrderRepo.create).mockResolvedValue({ ...mockOrder, status: 'cancelled', paymentStatus: 'failed' });

    const useCase = new CreateOrder(mockOrderRepo, mockProductRepo, mockPaymentService, mockAuditLog);
    await useCase.execute({ items: [{ productId: 'prod-1', quantity: 1 }] });

    expect(mockOrderRepo.create).toHaveBeenCalledWith(
      expect.objectContaining({ status: 'cancelled', paymentStatus: 'failed' })
    );
  });

  it('throws NotFoundError when product does not exist', async () => {
    vi.mocked(mockProductRepo.findById).mockResolvedValue(null);

    const useCase = new CreateOrder(mockOrderRepo, mockProductRepo, mockPaymentService, mockAuditLog);
    await expect(
      useCase.execute({ items: [{ productId: 'non-existent', quantity: 1 }] })
    ).rejects.toThrow(NotFoundError);

    expect(mockPaymentService.charge).not.toHaveBeenCalled();
    expect(mockOrderRepo.create).not.toHaveBeenCalled();
  });

  it('throws InsufficientStockError when quantity exceeds available stock', async () => {
    vi.mocked(mockProductRepo.findById).mockResolvedValue(makeProduct({ stock: 1 }));

    const useCase = new CreateOrder(mockOrderRepo, mockProductRepo, mockPaymentService, mockAuditLog);
    await expect(
      useCase.execute({ items: [{ productId: 'prod-1', quantity: 5 }] })
    ).rejects.toThrow(InsufficientStockError);

    expect(mockPaymentService.charge).not.toHaveBeenCalled();
    expect(mockOrderRepo.create).not.toHaveBeenCalled();
  });

  it('throws InsufficientStockError when stock is exactly zero', async () => {
    vi.mocked(mockProductRepo.findById).mockResolvedValue(makeProduct({ stock: 0 }));

    const useCase = new CreateOrder(mockOrderRepo, mockProductRepo, mockPaymentService, mockAuditLog);
    await expect(
      useCase.execute({ items: [{ productId: 'prod-1', quantity: 1 }] })
    ).rejects.toThrow(InsufficientStockError);
  });

  it('validates all items before charging payment', async () => {
    vi.mocked(mockProductRepo.findById)
      .mockResolvedValueOnce(makeProduct({ stock: 10 }))
      .mockResolvedValueOnce(null);

    const useCase = new CreateOrder(mockOrderRepo, mockProductRepo, mockPaymentService, mockAuditLog);
    await expect(
      useCase.execute({
        items: [
          { productId: 'prod-1', quantity: 1 },
          { productId: 'missing', quantity: 1 },
        ],
      })
    ).rejects.toThrow(NotFoundError);

    expect(mockPaymentService.charge).not.toHaveBeenCalled();
    expect(mockOrderRepo.create).not.toHaveBeenCalled();
  });
});
