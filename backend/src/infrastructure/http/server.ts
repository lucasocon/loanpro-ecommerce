import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import { getPool } from '../db/connection';
import { runMigrations } from '../db/migrate';
import { PostgresProductRepository } from '../db/postgres/ProductRepository';
import { PostgresOrderRepository } from '../db/postgres/OrderRepository';
import { PostgresImportJobRepository } from '../db/postgres/ImportJobRepository';
import { productRoutes } from './routes/products';
import { orderRoutes } from './routes/orders';
import { DomainError } from '../../domain/errors/DomainError';

const app = Fastify({ logger: true });

app.register(cors, { origin: true });
app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } });

app.setErrorHandler((error, _request, reply) => {
  if (error instanceof DomainError) {
    return reply.status(error.statusCode).send({ error: error.message, code: error.code });
  }
  if (error.validation) {
    return reply.status(400).send({ error: 'Validation error', details: error.validation });
  }
  app.log.error(error);
  return reply.status(500).send({ error: 'Internal server error' });
});

async function main() {
  const pool = getPool();
  await runMigrations(pool);

  const productRepo = new PostgresProductRepository(pool);
  const orderRepo = new PostgresOrderRepository(pool);
  const importJobRepo = new PostgresImportJobRepository(pool);

  await app.register(productRoutes, {
    prefix: '/api/products',
    productRepo,
    importJobRepo,
  });

  await app.register(orderRoutes, {
    prefix: '/api/orders',
    orderRepo,
    productRepo,
  });

  app.get('/health', async () => ({ status: 'ok' }));

  const port = parseInt(process.env.PORT ?? '3000', 10);
  await app.listen({ port, host: '0.0.0.0' });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
