import Fastify from 'fastify';
import cors from '@fastify/cors';
import multipart from '@fastify/multipart';
import rateLimit from '@fastify/rate-limit';
import { getPool } from '../db/connection';
import { runMigrations } from '../db/migrate';
import { PostgresProductRepository } from '../db/postgres/ProductRepository';
import { PostgresOrderRepository } from '../db/postgres/OrderRepository';
import { PostgresImportJobRepository } from '../db/postgres/ImportJobRepository';
import { PostgresImportFileStore } from '../db/postgres/PostgresImportFileStore';
import { PostgresAuditLogRepository } from '../db/postgres/AuditLogRepository';
import { FakePaymentService } from '../payment/FakePaymentService';
import { getJobQueue } from '../queue/JobQueue';
import { PgBossJobQueue } from '../queue/PgBossJobQueue';
import { ImportProducts, IMPORT_QUEUE_NAME, ImportJobPayload } from '../../application/products/ImportProducts';
import { productRoutes } from './routes/products';
import { orderRoutes } from './routes/orders';
import { DomainError } from '../../domain/errors/DomainError';

const app = Fastify({ logger: true });

app.register(cors, {
  origin: process.env.ALLOWED_ORIGINS?.split(',') ?? false,
});
app.register(multipart, { limits: { fileSize: 10 * 1024 * 1024 } });
app.register(rateLimit, { max: 100, timeWindow: '1 minute' });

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
  const auditLog = new PostgresAuditLogRepository(pool);
  const paymentService = new FakePaymentService();
  const queue = await getJobQueue();
  const pgBossQueue = new PgBossJobQueue(queue);
  const fileStore = new PostgresImportFileStore(pool);
  const importProducts = new ImportProducts(productRepo, importJobRepo, pgBossQueue, fileStore);
  await queue.work<ImportJobPayload>(IMPORT_QUEUE_NAME, async (jobs) => {
    for (const job of jobs) {
      await importProducts.process(job.data.jobId, job.data.fileStoreId);
    }
  });

  await app.register(productRoutes, {
    prefix: '/api/v1/products',
    productRepo,
    importJobRepo,
    auditLog,
    importProducts,
  });

  await app.register(orderRoutes, {
    prefix: '/api/v1/orders',
    orderRepo,
    paymentService,
    auditLog,
  });

  app.get('/health', async (_request, reply) => {
    try {
      await pool.query('SELECT 1');
      return reply.send({ status: 'ok', db: 'ok' });
    } catch {
      return reply.status(503).send({ status: 'error', db: 'unreachable' });
    }
  });

  const port = parseInt(process.env.PORT ?? '3000', 10);
  await app.listen({ port, host: '0.0.0.0' });
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
