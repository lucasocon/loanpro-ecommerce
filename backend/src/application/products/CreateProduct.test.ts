import { describe, it, expect, vi, beforeEach } from 'vitest';
import { CreateProduct } from './CreateProduct';
import { IProductRepository } from '../../domain/repositories/IProductRepository';
import { Product } from '../../domain/entities/Product';
import { ConflictError } from '../../domain/errors/DomainError';

const mockProduct: Product = {
  id: 'uuid-1',
  name: 'Test Product',
  sku: 'TP-001',
  description: null,
  category: null,
  price: 29.99,
  stock: 100,
  weightKg: null,
  createdAt: new Date(),
  updatedAt: new Date(),
};

const mockRepo: IProductRepository = {
  findById: vi.fn(),
  findBySku: vi.fn(),
  search: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
  delete: vi.fn(),
  upsertBySku: vi.fn(),
};

describe('CreateProduct', () => {
  beforeEach(() => vi.clearAllMocks());

  it('creates a product when the SKU is unique', async () => {
    vi.mocked(mockRepo.findBySku).mockResolvedValue(null);
    vi.mocked(mockRepo.create).mockResolvedValue(mockProduct);

    const useCase = new CreateProduct(mockRepo);
    const result = await useCase.execute({
      name: 'Test Product',
      sku: 'TP-001',
      price: 29.99,
      stock: 100,
    });

    expect(result).toEqual(mockProduct);
    expect(mockRepo.findBySku).toHaveBeenCalledWith('TP-001');
    expect(mockRepo.create).toHaveBeenCalledOnce();
  });

  it('throws ConflictError when SKU already exists', async () => {
    vi.mocked(mockRepo.findBySku).mockResolvedValue(mockProduct);

    const useCase = new CreateProduct(mockRepo);
    await expect(
      useCase.execute({ name: 'Other', sku: 'TP-001', price: 10, stock: 5 })
    ).rejects.toThrow(ConflictError);

    expect(mockRepo.create).not.toHaveBeenCalled();
  });
});
