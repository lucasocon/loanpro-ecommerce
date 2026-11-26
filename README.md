# LoanPro E-Commerce

An enterprise-grade e-commerce application: product catalog management, CSV bulk import, full-text search, and purchase flow with fake payment processing.

**Sample CSV received:** November 26, 2026

---

## Running locally

### Prerequisites

- [Docker](https://www.docker.com/) and Docker Compose

### Start

```bash
docker compose up --build
```

| Service  | URL                   |
|----------|-----------------------|
| Frontend | http://localhost:5173 |
| Backend API | http://localhost:3000 |
| PostgreSQL | localhost:5432 |

The backend runs database migrations automatically on startup. No manual setup required.

### Without Docker

**Requirements:** Node.js 20+, PostgreSQL 16

```bash
cp backend/.env.example backend/.env
# Edit DATABASE_URL, PORT, ALLOWED_ORIGINS

cd backend && npm install && npm run migrate && npm run dev

# In a second terminal:
cd frontend && npm install && npm run dev
```

### Tests

```bash
cd backend && npm test
```

---

## System Design

### Why PostgreSQL over DynamoDB or MongoDB

The challenge lists DynamoDB as a preferred skill. It was explicitly evaluated and ruled out for this domain.

Three constraints together made PostgreSQL the only reasonable choice:

**1. Full-text search is a first-class feature.** PostgreSQL's `tsvector` with a GIN index handles weighted relevance search natively — name matches rank above description matches, which rank above category matches. DynamoDB has no built-in FTS; adding it requires OpenSearch as a secondary index, with the operational overhead of keeping two stores in sync.

**2. The product schema is fully defined.** `price >= 0`, `stock >= 0`, `sku UNIQUE` — these are hard constraints with no flexibility trade-off. Document store flexibility adds nothing here and removes the database-level safety net.

**3. Purchase flow requires ACID transactions.** The stock deduction and order creation must be atomic. `SELECT FOR UPDATE` row-level locking prevents two concurrent requests from overselling the last unit. This is a DynamoDB anti-pattern — DynamoDB `TransactWriteItems` can handle it, but it's more brittle and harder to reason about than a SQL transaction.

Choosing the right tool over checking a preference box is what this section of the README is here to demonstrate.

---

### Concurrency: lock before payment, not after

The purchase flow has a subtle ordering constraint that matters in production.

**Wrong order (naive implementation):**
```
read stock → validate → process payment → deduct stock
```
If two requests pass the stock check simultaneously, both proceed to payment. Both succeed. Both try to deduct. One succeeds, one crashes — but payment was already charged for both.

**Correct order (this implementation):**
```
BEGIN transaction
  SELECT stock FOR UPDATE   ← serializes here; second request waits
  Validate stock            ← only one proceeds if stock = 1
  Deduct stock
  INSERT order (pending)
COMMIT
                            ← then, outside the transaction:
  charge payment
  confirmOrder() or cancelOrder()
```

Stock is locked and decremented atomically before the payment call. If payment fails, `cancelOrder()` restores stock in a separate transaction. The customer can only be charged if stock was successfully secured.

**The remaining distributed transaction gap:** if `confirmOrder()` fails after a successful payment charge (e.g., the database goes down for 10ms), the order stays in `pending` with payment charged. The production solution is a reconciliation job that scans for `pending` orders older than N minutes and resolves them by querying the payment gateway. This is not implemented — it's documented here because it's a real edge case in any payment integration.

---

### CSV Import: async job with file store

The import endpoint follows a **fire-and-poll** pattern designed for files that can grow large:

```
POST /import  → 202 Accepted { jobId }
              ← client polls GET /import/:jobId every second

worker (pg-boss):
  load file from import_file_store
  parse + validate rows
  upsert each valid row
  batch-insert errors (unnest, single query)
  mark job completed/failed
  delete file from store
```

**Why pg-boss instead of setImmediate:** `setImmediate` runs in the same Node.js process. If the process crashes during a large import, the job is lost with no recovery path. pg-boss persists jobs in PostgreSQL — on restart, unprocessed jobs are picked up and retried automatically. No additional infrastructure.

**Why store the file in the database before enqueuing:** passing a 10 MB CSV as a JSON array of integers in a pg-boss job payload is wasteful and fragile. Instead, the file is written to `import_file_store` (BYTEA column) before the job is enqueued. The job payload carries only the UUID reference. The worker loads the file, processes it, and deletes it on completion.

**Why batchSize: 1 on the worker:** pg-boss v10 delivers jobs in batches. If a worker processes batch [A, B, C] and B throws an infrastructure error, pg-boss retries the entire batch — including A and C, which already completed. With `batchSize: 1`, each job is delivered and retried independently.

**The CSV edge cases were intentional.** The sample file contains deliberate traps. The validator handles each explicitly:

| Row | Issue | Handling |
|-----|-------|----------|
| 4 | Price `$29.99` — currency symbol | Strip `$` before parsing |
| 7 | Price `free` — non-numeric | Reject with error; row skipped |
| 16 | Stock `-5` — negative | Reject: negative stock not allowed |
| 20 | Name `<script>alert('xss')</script>` | Stored as plain text; React escapes on render |
| 25 | Name empty | Reject: name is required |
| 29 | Name `Robert'); DROP TABLE products;--` | Parameterized queries make this harmless |
| 36, 56, 89 | Duplicate SKUs | Atomic `INSERT ... ON CONFLICT (sku) DO UPDATE` |
| 41 | Name `     ` — whitespace only | Trimmed to empty → rejected |
| 50 | Missing `weight_kg` | Treated as nullable, stored as NULL |
| 62–63 | Empty rows | Filtered before validation |

The validator uses a discriminated union — TypeScript infers `data` exists when `valid === true`, eliminating the need for non-null assertions.

Errors are batch-inserted using `unnest`, not N sequential queries:

```sql
INSERT INTO import_errors (id, import_job_id, row_number, field, raw_value, message)
SELECT gen_random_uuid(), $1, unnest($2::int[]), unnest($3::text[]), unnest($4::text[]), unnest($5::text[])
```

---

### Full-Text Search

Products are indexed with weighted tsvector:

```sql
setweight(to_tsvector('english', name), 'A') ||
setweight(to_tsvector('english', description), 'B') ||
setweight(to_tsvector('english', category), 'C')
```

A Postgres trigger keeps the index current on insert and update. Queries use `plainto_tsquery` (safe natural language input, no operator injection). Results rank by `ts_rank`.

This meets the search requirement without Elasticsearch or Typesense. Postgres FTS is production-viable up to tens of millions of rows. The repository interface (`IProductRepository.search`) is the seam where a dedicated search engine would plug in — application logic would not change.

---

### Soft Deletes and Audit Log

**Soft deletes:** Products are never hard-deleted. `DELETE /api/v1/products/:id` sets `deleted_at = NOW()`. All read queries filter `WHERE deleted_at IS NULL`. On CSV re-import, a soft-deleted product with the same SKU is restored and updated — no duplicate, no orphaned historical data.

**Audit log:** Every mutation to products and orders is recorded in `audit_log(entity_type, entity_id, action, payload, created_at)`. The audit log is append-only and never queried in the hot path — it exists for compliance and debugging.

---

## Architecture

### Hexagonal (Ports & Adapters)

```
backend/src/
├── domain/
│   ├── entities/          Product, Order, ImportJob — plain TypeScript interfaces
│   ├── errors/            DomainError hierarchy with HTTP status codes
│   ├── repositories/      IProductRepository, IOrderRepository, IAuditLogRepository...
│   └── services/          IPaymentService, IJobQueue — domain ports for external services
├── application/
│   ├── csv/               CsvParser, CsvValidator — pure computation, no I/O
│   ├── products/          CreateProduct, UpdateProduct, DeleteProduct, SearchProducts,
│   │                      GetProduct, ImportProducts — one file per use case
│   └── orders/            CreateOrder
└── infrastructure/
    ├── db/postgres/        PostgresProductRepository, PostgresOrderRepository...
    ├── payment/            FakePaymentService
    ├── queue/              PgBossJobQueue, JobQueue
    └── http/               Fastify server, routes
```

**The rule:** domain never imports from application or infrastructure. Application never imports from infrastructure. Infrastructure implements the interfaces defined in domain.

This is not ceremony — it has a concrete payoff: every use case is testable with mock repositories, with no database, no HTTP server, and no job queue. The 20 unit tests run in 130ms.

**Why CsvParser and CsvValidator live in `application/csv/`:** they are pure functions — no I/O, no external dependencies. They belong to the application layer (they implement business validation rules) rather than infrastructure (which is reserved for I/O adapters).

---

### Key design decisions in the domain layer

**`IOrderRepository.confirmOrder()` and `cancelOrder()` instead of `updateStatus()`:** a generic `updateStatus(id, status, paymentStatus)` hides the business rule that cancelling restores stock. Explicit method names make the intent readable at the call site in `CreateOrder.execute()`.

**`IPaymentService` in `domain/services/`:** payment is a service abstraction, not a repository. Repositories are about data access; services are about behavior. The distinction matters when the codebase grows.

**`OrderItemRequest` as a named type:** interfaces with anonymous inline types (`Array<{ productId: string; quantity: number }>`) are harder to reference, document, and extend. Named types in domain interfaces communicate intent.

**`ValidationResult` as a discriminated union:** TypeScript narrows `data` to `CreateProductInput` when `valid === true`. No non-null assertions, no runtime surprises.

---

### Database schema

```
products          id, name, sku (UNIQUE), description, category, price, stock,
                  weight_kg, search_vector (TSVECTOR, GIN index), deleted_at,
                  created_at, updated_at

orders            id, status, total, payment_status, created_at, updated_at
order_items       id, order_id (FK), product_id (FK), product_name, quantity,
                  price_at_purchase

import_jobs       id, filename, status, total_rows, imported_rows, failed_rows,
                  created_at, completed_at
import_errors     id, import_job_id (FK), row_number, field, raw_value, message
import_file_store id, data (BYTEA), created_at

audit_log         id, entity_type, entity_id, action, payload (JSONB), created_at
                  INDEX ON (entity_type, entity_id)
```

`price_at_purchase` on order_items snapshots the price at time of purchase. Price changes never retroactively alter completed orders — critical for accounting.

---

## API Reference

### Products

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/v1/products` | Search/list. Query params: `q`, `category`, `minPrice`, `maxPrice`, `page`, `limit` |
| `GET` | `/api/v1/products/:id` | Get by ID |
| `POST` | `/api/v1/products` | Create |
| `PUT` | `/api/v1/products/:id` | Update |
| `DELETE` | `/api/v1/products/:id` | Soft-delete |
| `POST` | `/api/v1/products/import` | Start async CSV import → `202 { jobId }` |
| `GET` | `/api/v1/products/import/:jobId` | Poll import job status |

### Orders

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/v1/orders` | Purchase. Locks stock → fakes payment → confirms or cancels. |
| `GET` | `/api/v1/orders/:id` | Get order with items |

### Health

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/health` | Returns `{ status, db }`. 503 if database unreachable. |

---

## Tech Stack

| Layer | Technology | Reason |
|-------|------------|--------|
| Backend | Fastify 4 + TypeScript | Low overhead, plugin-based DI, TypeScript-first |
| Frontend | React + TypeScript + Vite | Matches company stack, fast DX |
| Database | PostgreSQL 16 | ACID, FTS, row-level locking |
| Job queue | pg-boss | PostgreSQL-backed, survives process crashes, no extra infra |
| Validation | Zod | Runtime + compile-time type safety, coercion for query params |
| HTTP client | Axios + TanStack Query | Server state, cache invalidation, loading states |
| Container | Docker + docker-compose | Multi-stage builds, non-root user, HEALTHCHECK |

---

## Alternatives Considered

**Prisma vs raw `pg`:** Prisma's ORM abstraction makes `SELECT FOR UPDATE` awkward — it's a raw query escape hatch. Using raw `pg` with a typed repository layer keeps the SQL visible and the architecture honest. The tradeoff is more boilerplate; the gain is explicit control over every query that touches transactional stock management.

**Fastify vs Express:** Express is more familiar but Fastify has measurably lower overhead and first-class TypeScript support. For a new project with no existing Express dependency, Fastify is the better baseline.

**Next.js vs Vite SPA:** Next.js adds SSR complexity for an application with no SEO requirements. A Vite SPA served by nginx is simpler, deployable as a static build, and appropriate for an internal admin-style UI.

**Elasticsearch for search:** Justified at scale; unnecessary here. Postgres FTS with weighted fields covers the requirement without additional infrastructure. The repository interface is the upgrade seam.

---

## Production Considerations

Deliberate scope decisions — documented because knowing *when* to apply a pattern is as important as knowing the pattern.

**Authentication and RBAC:** No auth layer. Production requires JWT or session-based auth with role separation: admins manage products and import; customers search and purchase. Excluded because auth infrastructure would dominate the challenge without adding architectural signal.

**Stock reservation under flash sale load:** `SELECT FOR UPDATE` serializes requests at the database level. Under extreme concurrency (thousands of requests per second for one SKU), this becomes a bottleneck. The production pattern is a two-phase reservation: atomic decrement in Redis (`DECRBY` with rollback on negative), followed by async confirmation in Postgres. Redis sustains millions of atomic ops/second; Postgres does not.

**Pending order reconciliation:** If `confirmOrder()` throws after a successful payment charge (database connection drop, network partition), the order stays in `pending` with money collected. Resolution requires a reconciliation job that scans stale `pending` orders and queries the payment gateway to determine actual payment status. This is a standard pattern in any payment integration.

**Migration concurrency on deploy:** `runMigrations()` runs at startup. With multiple replicas deploying simultaneously, two instances may run migrations concurrently. The fix is a separate `npm run migrate` step in the deployment pipeline that runs once before any instance starts. Acceptable for a single-container deployment; necessary before horizontal scaling.

**PgBouncer:** The connection pool (max 10) is sufficient for a single instance. PgBouncer as a connection pooler between multiple app instances and Postgres is the standard solution at scale.

**Idempotency keys on orders:** A network timeout mid-purchase can cause the client to retry and create a duplicate order. Production order endpoints accept an `Idempotency-Key` header and deduplicate within a time window using a database index on `(key, created_at)`.
