import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CreateOrder } from './CreateOrder';
import { IOrderRepository } from '../../domain/repositories/IOrderRepository';
import { IProductRepository } from '../../domain/repositories/IProductRepository';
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

describe('CreateOrder', () => {
  beforeEach(() => vi.clearAllMocks());

  it('creates an order when stock is sufficient', async () => {
    vi.mocked(mockProductRepo.findById).mockResolvedValue(makeProduct({ stock: 10 }));
    vi.mocked(mockOrderRepo.create).mockResolvedValue(mockOrder);

    const useCase = new CreateOrder(mockOrderRepo, mockProductRepo);
    const result = await useCase.execute({
      items: [{ productId: 'prod-1', quantity: 2 }],
    });

    expect(result).toEqual(mockOrder);
    expect(mockOrderRepo.create).toHaveBeenCalledOnce();
  });

  it('throws NotFoundError when product does not exist', async () => {
    vi.mocked(mockProductRepo.findById).mockResolvedValue(null);

    const useCase = new CreateOrder(mockOrderRepo, mockProductRepo);
    await expect(
      useCase.execute({ items: [{ productId: 'non-existent', quantity: 1 }] })
    ).rejects.toThrow(NotFoundError);

    expect(mockOrderRepo.create).not.toHaveBeenCalled();
  });

  it('throws InsufficientStockError when quantity exceeds available stock', async () => {
    vi.mocked(mockProductRepo.findById).mockResolvedValue(makeProduct({ stock: 1 }));

    const useCase = new CreateOrder(mockOrderRepo, mockProductRepo);
    await expect(
      useCase.execute({ items: [{ productId: 'prod-1', quantity: 5 }] })
    ).rejects.toThrow(InsufficientStockError);

    expect(mockOrderRepo.create).not.toHaveBeenCalled();
  });

  it('throws InsufficientStockError when stock is exactly zero', async () => {
    vi.mocked(mockProductRepo.findById).mockResolvedValue(makeProduct({ stock: 0 }));

    const useCase = new CreateOrder(mockOrderRepo, mockProductRepo);
    await expect(
      useCase.execute({ items: [{ productId: 'prod-1', quantity: 1 }] })
    ).rejects.toThrow(InsufficientStockError);
  });

  it('validates all items before creating the order', async () => {
    vi.mocked(mockProductRepo.findById)
      .mockResolvedValueOnce(makeProduct({ stock: 10 }))
      .mockResolvedValueOnce(null);

    const useCase = new CreateOrder(mockOrderRepo, mockProductRepo);
    await expect(
      useCase.execute({
        items: [
          { productId: 'prod-1', quantity: 1 },
          { productId: 'missing', quantity: 1 },
        ],
      })
    ).rejects.toThrow(NotFoundError);

    expect(mockOrderRepo.create).not.toHaveBeenCalled();
  });
});
