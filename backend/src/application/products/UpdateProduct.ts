import { z } from 'zod';
import { NotFoundError } from '../../domain/errors/DomainError';
import { IProductRepository } from '../../domain/repositories/IProductRepository';
import { Product } from '../../domain/entities/Product';

export const UpdateProductSchema = z.object({
  name: z.string().trim().min(1).optional(),
  description: z.string().trim().optional(),
  category: z.string().trim().optional(),
  price: z.number().nonnegative().optional(),
  stock: z.number().int().nonnegative().optional(),
  weightKg: z.number().nonnegative().optional(),
});

export type UpdateProductDTO = z.infer<typeof UpdateProductSchema>;

export class UpdateProduct {
  constructor(private readonly productRepository: IProductRepository) {}

  async execute(id: string, dto: UpdateProductDTO): Promise<Product> {
    const existing = await this.productRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Product', id);
    }
    return this.productRepository.update(id, dto);
  }
}
