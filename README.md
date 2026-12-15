# Tech House Learning Hub

A curated, searchable library of Tech House production tutorials, organised by
**technique** (rolling basslines, minimal percussion, FM hits, groove,
arrangement…) rather than by YouTube channel. Videos stay hosted on YouTube and
are always credited and linked to their creators.

The product brief is kept outside the repository.

## Stack

| Layer | Choice |
|---|---|
| Web app | Next.js 16 (App Router), React 19, TypeScript (strict) |
| Styling | Tailwind CSS 4 |
| Database | PostgreSQL (local: Docker; production: Neon) |
| ORM / migrations | Drizzle ORM + drizzle-kit (SQL migrations in `drizzle/`) |
| Validation | Zod, shared between admin forms and the server |
| Tests | Vitest; DB tests run real migrations against PGlite (in-process Postgres) |

## Getting started

```bash
npm install
cp .env.example .env.local      # then adjust DATABASE_URL if needed
docker compose up -d --wait     # local Postgres on localhost:54329
npm run db:migrate
npm run db:seed                 # categories, DAWs, plugins only; never videos
npm run dev
```

## Scripts

| Script | Purpose |
|---|---|
| `npm run dev` / `build` / `start` | Next.js |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | Vitest (no database server needed) |
| `npm run check` | lint + typecheck + tests |
| `npm run db:generate` | Create a new SQL migration after changing `src/db/schema.ts` |
| `npm run db:migrate` | Apply pending migrations to `DATABASE_URL` |
| `npm run db:seed` | Insert initial taxonomy (idempotent; never overwrites editor changes) |
| `npm run db:studio` | Drizzle Studio |

## Project layout

```
drizzle/                    SQL migrations (generated, committed)
src/
  app/                      Next.js routes (presentation)
  db/
    schema.ts               Tables, enums, constraints
    client.ts               postgres-js + Drizzle client factory
    seed-taxonomy.ts        Idempotent taxonomy seed
    migrate.ts, seed.ts     CLI entry points
  lib/
    taxonomy/               Category seed definitions and controlled vocabularies
    validation/             Zod schemas for videos, chapters, channels
    youtube.ts              Video-ID parsing and official watch/embed URLs
    time.ts, slug.ts        Timestamp and slug helpers
```

## Data model notes

- Categories, tags, DAWs and plugins are database tables managed by editors. The
  files in `src/lib/taxonomy/` are only the initial seed.
- Difficulty, video type, editorial status and resource type are Postgres enums.
  Language is validated text (`en`, `hu`, `other`) so adding a language needs no migration.
- Unknown metadata is stored as `NULL`, never guessed.
- Video statuses: `draft`, `published`, `needs_review`, `unavailable`, and
  `archived` (added so editors can retire records without deleting them).
- `embed_allowed` lets editors mark videos whose embedding is disabled; pages then
  link to YouTube instead of embedding.
- `video_categories.is_primary` picks the category shown on cards.
- Learning-path steps can point to a video, a category, or neither (explanatory step).
- Chapter rules are enforced twice: in the database (start ≥ 0, end > start) and in
  validation (chapters must fit inside the video's duration when it is known).

## Database and deployment

- Use a **dedicated** database (or at least a separate schema) if this shares a Neon
  project with another app. Migrations here only touch this project's tables.
- On Vercel, use Neon's **pooled** connection string. The client disables prepared
  statements for compatibility with the pooler.
- Run `npm run db:migrate` before deploying a build that depends on a new migration.
  Neon point-in-time restore covers backups; take a branch snapshot before risky migrations.
- Never commit `.env*` files other than `.env.example`.

## Content policy

Only official YouTube embeds and links are used. Nothing is downloaded, re-hosted or
scraped. Sample data in tests uses placeholder IDs and does not describe real videos.
