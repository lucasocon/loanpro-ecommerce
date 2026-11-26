import { NotFoundError } from '../../domain/errors/DomainError';
import { IProductRepository } from '../../domain/repositories/IProductRepository';
import { IAuditLogRepository } from '../../domain/repositories/IAuditLogRepository';

export class DeleteProduct {
  constructor(
    private readonly productRepository: IProductRepository,
    private readonly auditLog: IAuditLogRepository
  ) {}

  async execute(id: string): Promise<void> {
    const existing = await this.productRepository.findById(id);
    if (!existing) {
      throw new NotFoundError('Product', id);
    }
    await this.productRepository.delete(id);
    await this.auditLog.log('product', id, 'delete', { sku: existing.sku });
  }
}
