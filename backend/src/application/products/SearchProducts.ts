import { IProductRepository, PaginatedProducts, ProductSearchParams } from '../../domain/repositories/IProductRepository';

export class SearchProducts {
  constructor(private readonly productRepository: IProductRepository) {}

  async execute(params: ProductSearchParams): Promise<PaginatedProducts> {
    return this.productRepository.search({
      ...params,
      page: params.page ?? 1,
      limit: Math.min(params.limit ?? 20, 100),
    });
  }
}
