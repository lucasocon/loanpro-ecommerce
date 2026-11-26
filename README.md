# LoanPro E-Commerce Challenge

An enterprise-grade e-commerce application with product management, CSV import, full-text search, and purchase flow.

**Sample CSV downloaded:** November 26, 2026

---

## Running locally

### Prerequisites

- [Docker](https://www.docker.com/) and Docker Compose

### Start the full stack

```bash
docker compose up --build
```

| Service  | URL                   |
|----------|-----------------------|
| Frontend | http://localhost:5173 |
| Backend  | http://localhost:3000 |
| Database | localhost:5432        |

### Local development (without Docker)

**Requirements:** Node.js 20+, PostgreSQL 16

```bash
# 1. Start a local Postgres instance and set the connection string
cp backend/.env.example backend/.env
# Edit backend/.env with your local DATABASE_URL

# 2. Run database migrations
cd backend && npm install && npm run migrate

# 3. Start the backend
npm run dev

# 4. Start the frontend (new terminal)
cd frontend && npm install && npm run dev
```

---

## Architecture

### Hexagonal Architecture (Ports & Adapters)

The backend is structured around three concentric layers:

```
domain/          Pure business entities and rules. No framework dependencies.
application/     Use cases: one file per operation, one responsibility.
infrastructure/  Adapters: Postgres, HTTP (Fastify), CSV parser.
```

The domain layer defines repository interfaces (`IProductRepository`, `IOrderRepository`). The infrastructure layer implements them. This means the application logic never imports from `pg`, `fastify`, or any I/O library — it only speaks the domain's own language.

**Why this matters for this codebase:** when the team decides to swap the HTTP framework or add a Redis cache layer, the domain and application code stays untouched. The seam is explicit and enforced by TypeScript interfaces.

### Database: PostgreSQL

Chosen over NoSQL (DynamoDB, MongoDB) for three reasons:

1. **Full-text search is a first-class requirement.** PostgreSQL's `tsvector` with a GIN index handles this natively, with relevance ranking via `ts_rank`. Adding a document store would require a secondary search service (OpenSearch/Elasticsearch), introducing operational overhead for no data-model benefit.

2. **The product catalog has a well-defined schema.** The flexibility of a document store offers no advantage here. Fields like `price`, `stock`, and `sku` have hard constraints (non-negative, unique) — SQL enforces these at the database level as a last-resort safety net.

3. **Purchase flow requires ACID transactions.** Stock deduction and order creation must be atomic. PostgreSQL's row-level locking (`SELECT FOR UPDATE`) prevents race conditions when two users purchase the last unit simultaneously.

**DynamoDB considered and ruled out:** DynamoDB is listed as a preferred skill for the role and was explicitly evaluated. The decision to use PostgreSQL was made because of points 1 and 3 above. This trade-off is documented here rather than hidden — choosing the right tool matters more than checking a preference box.

### Concurrency: SELECT FOR UPDATE

The order creation flow acquires a row-level lock on each product before reading stock:

```sql
SELECT id, name, price, stock FROM products WHERE id = $1 FOR UPDATE;
```

This runs inside a database transaction. If two requests arrive simultaneously for the last unit, the second waits for the first to commit. If stock is insufficient, the transaction rolls back and stock is restored. This eliminates the overselling race condition without application-level locking or queuing infrastructure.

### Full-Text Search

Product names, descriptions, and categories are indexed as a `tsvector` column, updated automatically via a Postgres trigger on insert and update. Search queries use `plainto_tsquery`, which handles natural language input safely (no operator injection). Results are ranked by `ts_rank`.

This covers the search requirement without Elasticsearch or Typesense. For a catalog of thousands of products, Postgres FTS is well within performance bounds.

### API Versioning

All routes are prefixed with `/api/v1/`. This allows breaking changes to be introduced in a future `/api/v2/` without affecting existing clients — a critical requirement for any API consumed by multiple teams or external integrations.

### Rate Limiting

Global rate limit of 100 requests per minute per IP via `@fastify/rate-limit`. Exceeding the limit returns `429 Too Many Requests` with a `Retry-After` header. The limit is intentionally conservative for a challenge; production values would be tuned per endpoint (e.g., the import endpoint could be more restrictive than the product listing).

### Soft Deletes

Products are never hard-deleted. The `DELETE /api/v1/products/:id` endpoint sets `deleted_at = NOW()` instead of removing the row. This preserves referential integrity for existing orders and maintains an audit trail. All read queries filter `WHERE deleted_at IS NULL`. On CSV re-import, a soft-deleted product with the same SKU is restored and updated rather than creating a duplicate.

### Async CSV Import

The import endpoint returns `202 Accepted` immediately with a `jobId`:

```json
{ "jobId": "uuid", "status": "processing", "message": "Import started. Poll /import/:id for results." }
```

Processing runs asynchronously via `setImmediate`. The frontend polls `GET /api/v1/products/import/:jobId` every second until the job reaches `completed` or `failed`. In production this would be a dedicated worker consuming from a message queue (SQS, BullMQ) — the `import_jobs` table and polling contract are already in place for that upgrade without changing the API surface.

### CSV Import Pipeline

The sample CSV contains intentional edge cases. The import pipeline handles all of them:

| Issue | Handling |
|-------|----------|
| `$29.99` — price with currency symbol | Strip leading `$` before parsing |
| `free` — non-numeric price | Record as validation error, skip row |
| Stock `-5` — negative integer | Reject with explicit error message |
| `<script>alert('xss')</script>` — XSS in name | Stored as plain text; escaped on output by React. Parameterized queries prevent SQL injection regardless. |
| `Robert'); DROP TABLE products;--` — SQL injection attempt | Parameterized queries make this harmless |
| Empty or whitespace-only name | Reject: name is required |
| Empty rows | Filtered before validation |
| Missing `weight_kg` | Treated as nullable, stored as `NULL` |
| Duplicate SKU | UPSERT: update the existing product |

The import endpoint returns a structured report with the count of imported rows, failed rows, and a per-row error log including field name and raw value. This makes it actionable for the operator — they know exactly which rows failed and why.

**UPSERT decision:** when a CSV contains a duplicate SKU (the sample has `RS-001` and `BS-021` appearing multiple times with different data), the last occurrence wins via `ON CONFLICT` semantics. This is documented and can be changed to "skip on conflict" if the business rule changes. The choice is made explicit in `ProductRepository.upsertBySku`.

### Payment Flow

Payment is intentionally faked. The `fakePayment` method in `OrderRepository` simulates a successful payment for all non-negative totals. The architecture isolates this behind the order creation use case, so replacing it with a real provider (Stripe, Braintree) means implementing one method and wiring it in — no changes to routing, controllers, or the domain.

If payment fails, the transaction rolls back stock before committing the failed order record. The order is persisted with `status: cancelled` and `payment_status: failed` for auditability.

---

## Tech Stack

| Layer | Technology | Reason |
|-------|------------|--------|
| Backend | Fastify + TypeScript | Type-safe, low overhead, plugin-based |
| Frontend | React + TypeScript + Vite | Standard, fast DX, matches company stack |
| Database | PostgreSQL 16 | ACID, FTS, row-level locking |
| Validation | Zod | Runtime + compile-time type safety |
| HTTP client | Axios + TanStack Query | Caching, loading states, invalidation |
| Container | Docker + docker-compose | Multi-stage builds, minimal image sizes |

---

## Testing

```bash
cd backend && npm test
```

22 unit tests covering the two most critical layers:

**CSV Validator** — every intentional edge case from the sample CSV: currency-prefixed prices, non-numeric prices, negative stock, XSS payloads, SQL injection attempts, empty names, whitespace-only names, missing optional fields, and multi-error accumulation per row.

**Use cases** — business rules tested in isolation with mock repositories (no database required): SKU uniqueness enforcement in `CreateProduct`, stock sufficiency and product existence checks in `CreateOrder`.

---

## API Reference

### Products

| Method | Path | Description |
|--------|------|-------------|
| `GET` | `/api/v1/products` | List/search products. Params: `q`, `category`, `minPrice`, `maxPrice`, `page`, `limit` |
| `GET` | `/api/v1/products/:id` | Get product by ID |
| `POST` | `/api/v1/products` | Create product |
| `PUT` | `/api/v1/products/:id` | Update product |
| `DELETE` | `/api/v1/products/:id` | Soft-delete product |
| `POST` | `/api/v1/products/import` | Start async CSV import. Returns `202` with `jobId`. |
| `GET` | `/api/v1/products/import/:jobId` | Poll import job status and error report |

### Orders

| Method | Path | Description |
|--------|------|-------------|
| `POST` | `/api/v1/orders` | Create order (stock deduction + fake payment, transactional) |
| `GET` | `/api/v1/orders/:id` | Get order by ID |

---

## Alternatives Considered

**Fastify vs Express:** Express is more familiar but Fastify has built-in TypeScript support, schema-based validation, and measurably lower overhead. For a new project, Fastify is the better baseline.

**Prisma vs raw `pg`:** Prisma would add a generated client and type-safe queries. It was ruled out because the ORM abstraction hides the `SELECT FOR UPDATE` pattern that is critical for the purchase flow — that query needs to be explicit. Raw `pg` with a typed repository layer keeps the SQL visible and the architecture honest.

**Server-side rendering (Next.js) vs SPA:** Next.js would add SSR complexity for a challenge with no SEO requirements. A Vite SPA served by nginx is simpler, faster to build, and the right tool for an internal admin-style UI.

**Redis for sessions/cache:** Not included. There are no authenticated sessions in this scope and the query load doesn't justify a caching layer. If this were a multi-tenant production app, Redis would be the first addition.

---

## Production Considerations

These are deliberate scope decisions — not oversights. Each is documented because knowing *when* to apply a pattern is as important as knowing the pattern itself.

**Authentication and RBAC:** The application has no auth layer. A production system would require JWT-based authentication and role-based access control separating admin operations (product management, CSV import) from customer operations (search, purchase). Skipped here because auth infrastructure would dominate the challenge without adding architectural signal.

**Redis for stock reservation under high load:** `SELECT FOR UPDATE` is correct for this scale but creates a serialization bottleneck under extreme concurrency (e.g., flash sales). The production pattern is a two-phase approach: atomic stock reservation in Redis (`DECRBY` with rollback), followed by async confirmation in Postgres. Redis can sustain millions of atomic operations per second; Postgres cannot.

**Message queue for async import:** The current `setImmediate`-based async runs in the same Node.js process. For large files or high import volume, this would block the event loop under load. A dedicated worker consuming from SQS or BullMQ is the production upgrade — the `import_jobs` polling contract is already in place.

**PgBouncer:** Node's connection pool (max 10) is sufficient for a single instance but Postgres has a hard limit on total connections. PgBouncer as a connection pooler between app servers and Postgres is the standard solution for multi-instance deployments.

**Idempotency keys on orders:** A network timeout mid-purchase could cause the client to retry and create a duplicate order. Production order endpoints accept an `Idempotency-Key` header and deduplicate within a time window.

**Elasticsearch/Typesense at scale:** Postgres FTS handles millions of rows comfortably. Beyond that, a dedicated search engine provides better relevance tuning, faceted filters, and horizontal scalability. The repository interface (`IProductRepository.search`) is the seam where this upgrade would happen — the application layer would not change.
