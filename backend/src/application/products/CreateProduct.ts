import { z } from 'zod';
import { ConflictError } from '../../domain/errors/DomainError';
import { IProductRepository } from '../../domain/repositories/IProductRepository';
import { IAuditLogRepository } from '../../domain/repositories/IAuditLogRepository';
import { Product } from '../../domain/entities/Product';

export const CreateProductSchema = z.object({
  name: z.string().trim().min(1, 'Name is required'),
  sku: z.string().trim().min(1, 'SKU is required'),
  description: z.string().trim().optional(),
  category: z.string().trim().optional(),
  price: z.number().nonnegative('Price must be non-negative'),
  stock: z.number().int().nonnegative('Stock must be non-negative'),
  weightKg: z.number().nonnegative().optional(),
});

export type CreateProductDTO = z.infer<typeof CreateProductSchema>;

export class CreateProduct {
  constructor(
    private readonly productRepository: IProductRepository,
    private readonly auditLog: IAuditLogRepository
  ) {}

  async execute(dto: CreateProductDTO): Promise<Product> {
    const existing = await this.productRepository.findBySku(dto.sku);
    if (existing) {
      throw new ConflictError(`A product with SKU "${dto.sku}" already exists`);
    }
    const product = await this.productRepository.create(dto);
    await this.auditLog.log('product', product.id, 'create', { sku: product.sku, name: product.name });
    return product;
  }
}
