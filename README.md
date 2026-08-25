# Bookmark Manager — GraphQL API

A high-performance, robust GraphQL API for managing folders and bookmarks built with **Bun**, **TypeScript** (Strict Mode, Zero `any`), **GraphQL Yoga** (Schema-First), **PostgreSQL**, and **Prisma ORM**.

---

## 📑 Table of Contents
- [Architecture & Tech Stack](#-architecture--tech-stack)
- [Getting Started & Local Setup](#-getting-started--local-setup)
- [Environment Variables](#-environment-variables)
- [Database & Migrations](#-database--migrations)
- [Running Automated Tests](#-running-automated-tests)
- [Sanity Check](#-sanity-check)
- [GraphQL API Reference](#-graphql-api-reference)
- [Cursor-Based Pagination Approach](#-cursor-based-pagination-approach)
- [Validation & Error Handling](#-validation--error-handling)
- [How I'd Extend This (Production Scaling)](#-how-id-extend-this-production-scaling)

---

## 🛠 Architecture & Tech Stack

- **Runtime**: [Bun](https://bun.sh/) (v1.1+)
- **Language**: [TypeScript](https://www.typescriptlang.org/) (Strict Mode enabled, explicit typing, zero `any`)
- **GraphQL Engine**: [GraphQL Yoga](https://the-guild.dev/graphql/yoga-server) (Schema-first SDL approach)
- **Database**: [PostgreSQL 16](https://www.postgresql.org/) running via Docker Compose
- **ORM**: [Prisma](https://www.prisma.io/) with auto-generated declarative SQL migrations
- **Validation**: [Zod](https://zod.dev/) for runtime input sanitization & strict URL/title validation
- **CI/CD**: GitHub Actions workflow running lint, typecheck, migrations, and PostgreSQL integration tests

---

## 🚀 Getting Started & Local Setup

### Prerequisites
- [Bun](https://bun.sh/) (`curl -fsSL https://bun.sh/install | bash` or `powershell -c "irm bun.sh/install.ps1 | iex"`)
- [Docker](https://www.docker.com/) & Docker Compose

### One-Command Setup Flow

```bash
# 1. Start local PostgreSQL database container
docker compose up -d

# 2. Install project dependencies
bun install

# 3. Generate Prisma client & apply database migrations
bun run gendb

# 4. Start GraphQL server in development mode
bun run dev
```

The GraphQL API and interactive GraphiQL playground will be accessible at:
👉 **`http://localhost:4000/graphql`**

---

## 🔐 Environment Variables

Configuration is validated at startup using Zod. Copy `.env.example` to `.env`:

```bash
cp .env.example .env
```

| Variable | Description | Default / Example Value |
| :--- | :--- | :--- |
| `DATABASE_URL` | PostgreSQL connection string | `postgresql://postgres:postgres@localhost:5432/bookmark_db?schema=public` |
| `PORT` | HTTP Server Port | `4000` |
| `NODE_ENV` | Environment mode (`development`, `production`, `test`) | `development` |

---

## 🗄 Database & Migrations

The database models are defined in [prisma/schema.prisma](prisma/schema.prisma):
- **Folder**: Stores folder metadata with indexes on `createdAt`.
- **Bookmark**: Stores title, URL, tags array, and `folderId` relation (`onDelete: Cascade`) with indexes on `folderId`, `createdAt`, and `title`.

### Migration Commands

```bash
# Apply migrations to database (used in setup/CI)
bun run gendb

# Create and apply new migrations during schema changes
bun run db:migrate

# Open Prisma Studio to inspect records via GUI
bun run db:studio
```

---

## 🧪 Running Automated Tests

The automated test suite contains **unit tests** with mocked repositories and **integration tests** that run real GraphQL operations against the live PostgreSQL database.

```bash
# Run all unit tests
bun run test:unit

# Run PostgreSQL integration tests
bun run test:integration

# Run the complete test suite (all unit & integration tests)
bun test
```

---

## 🧹 Sanity Check

Run the all-in-one sanity script to execute ESLint, TypeScript compiler checks, and unit tests:

```bash
bun run sanity
```

---

## 📖 GraphQL API Reference

### Queries

#### 1. `folders: [Folder!]!`
Fetches all folders ordered by creation date.

```graphql
query GetAllFolders {
  folders {
    id
    name
    createdAt
  }
}
```

#### 2. `folder(id: ID!): Folder`
Fetches a single folder along with its nested bookmarks.

```graphql
query GetFolderWithBookmarks($id: ID!) {
  folder(id: $id) {
    id
    name
    createdAt
    bookmarks {
      id
      title
      url
      tags
      createdAt
    }
  }
}
```

#### 3. `bookmarks(folderId: ID, search: String, take: Int, cursor: String): BookmarkConnection!`
Fetches bookmarks with optional folder filtering, case-insensitive substring title search, and cursor-based pagination.

```graphql
query GetBookmarks($folderId: ID, $search: String, $take: Int, $cursor: String) {
  bookmarks(folderId: $folderId, search: $search, take: $take, cursor: $cursor) {
    edges {
      cursor
      node {
        id
        title
        url
        tags
        folderId
        createdAt
      }
    }
    pageInfo {
      hasNextPage
      endCursor
    }
    totalCount
  }
}
```

---

### Mutations

#### 1. `createFolder(input: CreateFolderInput!): Folder!`
Creates a new folder.

```graphql
mutation CreateFolder($input: CreateFolderInput!) {
  createFolder(input: $input) {
    id
    name
    createdAt
  }
}
```
*Variables:*
```json
{
  "input": {
    "name": "Backend Engineering"
  }
}
```

#### 2. `createBookmark(input: CreateBookmarkInput!): Bookmark!`
Creates a bookmark within a specified folder.

```graphql
mutation CreateBookmark($input: CreateBookmarkInput!) {
  createBookmark(input: $input) {
    id
    title
    url
    tags
    folderId
    createdAt
  }
}
```
*Variables:*
```json
{
  "input": {
    "title": "GraphQL Yoga Documentation",
    "url": "https://the-guild.dev/graphql/yoga-server",
    "folderId": "<FOLDER_ID>",
    "tags": ["graphql", "yoga", "typescript"]
  }
}
```

#### 3. `updateBookmark(id: ID!, input: UpdateBookmarkInput!): Bookmark!`
Updates an existing bookmark's title, URL, tags, or folder.

```graphql
mutation UpdateBookmark($id: ID!, $input: UpdateBookmarkInput!) {
  updateBookmark(id: $id, input: $input) {
    id
    title
    url
    tags
    folderId
  }
}
```

#### 4. `moveBookmark(id: ID!, folderId: ID!): Bookmark!`
Moves an existing bookmark to a new destination folder.

```graphql
mutation MoveBookmark($id: ID!, $folderId: ID!) {
  moveBookmark(id: $id, folderId: $folderId) {
    id
    title
    folderId
    folder {
      id
      name
    }
  }
}
```

#### 5. `deleteBookmark(id: ID!): Boolean!`
Deletes a bookmark by ID.

```graphql
mutation DeleteBookmark($id: ID!) {
  deleteBookmark(id: $id)
}
```

---

## ⚡ Cursor-Based Pagination Approach

### Design & Mechanics
1. **Deterministic Ordering**: Bookmarks are sorted by `createdAt DESC, id DESC`. Using the unique `id` as a secondary tie-breaker prevents record skips or duplicates when multiple bookmarks share the exact same timestamp.
2. **Opaque Cursors**: The cursor returned in each `BookmarkEdge` is a base64url-encoded JSON payload containing `{ id, createdAt }`. This ensures client decoupling from internal database representation.
3. **Efficient Querying**:
   - The query fetches `take + 1` records from PostgreSQL utilizing the `id` cursor and `createdAt` index.
   - If `records.length > take`, `pageInfo.hasNextPage` is marked as `true`, and the result is sliced to `take`.
   - `pageInfo.endCursor` is extracted from the last item of the current slice.
4. **Relay-Compliant Connection**: Returns `{ edges: [{ cursor, node }], pageInfo: { hasNextPage, endCursor }, totalCount }`.

---

## 🛡 Validation & Error Handling

- **Title Validation**: Rejects empty strings or whitespace-only inputs.
- **URL Validation**: Enforces valid `http:` or `https:` protocols and valid hostnames, rejecting `javascript:` pseudo-protocols or malformed URLs.
- **Structured GraphQL Errors**:
  - Missing resources (e.g. invalid `folderId` or `bookmarkId`) throw `NotFoundError` with extension code `NOT_FOUND` (HTTP 404).
  - Validation failures throw `ValidationError` with extension code `BAD_USER_INPUT` (HTTP 400) and an array of field-specific error messages.

---

## 🚀 How I'd Extend This (Production Scaling)

If evolving this system for enterprise production scale:

1. **Authentication & Authorization**:
   - Integrate JWT/OAuth2 (e.g. Clerk, Auth0, or Supabase Auth) via Yoga plugin context.
   - Add user ownership (`userId`) to `Folder` and `Bookmark` models with row-level security and permission middleware.

2. **Caching & N+1 Prevention**:
   - Implement **DataLoader** batches on field resolvers (`Folder.bookmarks` and `Bookmark.folder`) to eliminate N+1 queries.
   - Add Redis-backed response caching for top-level folder queries and search results with cache invalidation on mutations.

3. **Advanced Search**:
   - Implement PostgreSQL full-text search with `tsvector` and `GIN` indexes, or integrate Meilisearch/Elasticsearch for typo-tolerant autocomplete, tag filtering, and semantic search.

4. **Observability & Reliability**:
   - Add OpenTelemetry tracing to measure resolver latencies.
   - Integrate Prometheus metrics and structured logging (Pino/Winston).
   - Add GraphQL query depth and complexity limiting plugins (`graphql-armor`) to protect against malicious nested queries.

5. **Infrastructure & Scaling**:
   - Use PgBouncer for database connection pooling.
   - Deploy Docker container horizontally across AWS ECS or GCP Cloud Run with auto-scaling.
