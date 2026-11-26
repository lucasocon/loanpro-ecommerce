import { FastifyInstance, FastifyPluginOptions } from 'fastify';
import { z } from 'zod';
import { IProductRepository } from '../../../domain/repositories/IProductRepository';
import { IImportJobRepository } from '../../../domain/repositories/IImportJobRepository';
import { IAuditLogRepository } from '../../../domain/repositories/IAuditLogRepository';
import { CreateProduct, CreateProductSchema } from '../../../application/products/CreateProduct';
import { UpdateProduct, UpdateProductSchema } from '../../../application/products/UpdateProduct';
import { DeleteProduct } from '../../../application/products/DeleteProduct';
import { GetProduct } from '../../../application/products/GetProduct';
import { SearchProducts } from '../../../application/products/SearchProducts';
import { ImportProducts } from '../../../application/products/ImportProducts';

const SearchQuerySchema = z.object({
  q: z.string().optional(),
  category: z.string().optional(),
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  page: z.coerce.number().int().positive().default(1),
  limit: z.coerce.number().int().positive().max(100).default(20),
});

interface ProductRoutesOptions extends FastifyPluginOptions {
  productRepo: IProductRepository;
  importJobRepo: IImportJobRepository;
  auditLog: IAuditLogRepository;
  importProducts: ImportProducts;
}

export async function productRoutes(app: FastifyInstance, opts: ProductRoutesOptions) {
  const { productRepo, importJobRepo, auditLog, importProducts } = opts;

  app.get('/', async (request, reply) => {
    const parsed = SearchQuerySchema.safeParse(request.query);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Invalid query parameters', details: parsed.error.flatten() });
    }
    const { q, category, minPrice, maxPrice, page, limit } = parsed.data;
    const useCase = new SearchProducts(productRepo);
    const result = await useCase.execute({ query: q, category, minPrice, maxPrice, page, limit });
    return reply.send(result);
  });

  app.get('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const useCase = new GetProduct(productRepo);
    const product = await useCase.execute(id);
    return reply.send(product);
  });

  app.post('/', async (request, reply) => {
    const parsed = CreateProductSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Validation error', details: parsed.error.flatten() });
    }
    const useCase = new CreateProduct(productRepo, auditLog);
    const product = await useCase.execute(parsed.data);
    return reply.status(201).send(product);
  });

  app.put('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const parsed = UpdateProductSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({ error: 'Validation error', details: parsed.error.flatten() });
    }
    const useCase = new UpdateProduct(productRepo, auditLog);
    const product = await useCase.execute(id, parsed.data);
    return reply.send(product);
  });

  app.delete('/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const useCase = new DeleteProduct(productRepo, auditLog);
    await useCase.execute(id);
    return reply.status(204).send();
  });

  app.post('/import', async (request, reply) => {
    const data = await request.file();
    if (!data) {
      return reply.status(400).send({ error: 'No file uploaded' });
    }
    const buffer = await data.toBuffer();
    const job = await importProducts.start(data.filename, buffer);
    return reply.status(202).send({
      jobId: job.id,
      status: job.status,
      message: 'Import started. Poll /import/:id for results.',
    });
  });

  app.get('/import/:jobId', async (request, reply) => {
    const { jobId } = request.params as { jobId: string };
    const job = await importJobRepo.findById(jobId);
    if (!job) {
      return reply.status(404).send({ error: `Import job "${jobId}" not found` });
    }
    return reply.send(job);
  });
}
