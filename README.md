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
| Admin sign-in | Neon Auth (`@neon/auth`, managed Better Auth); users live in the `neon_auth` schema |
| Tests | Vitest; DB tests run real migrations against PGlite (in-process Postgres) |

## Getting started

```bash
npm install
cp .env.example .env.local      # then adjust DATABASE_URL if needed
docker compose up -d --wait     # local Postgres on localhost:54329
npm run db:migrate
npm run db:seed                 # categories, DAWs, plugins only; never videos
npm run db:sample               # optional, local only: "[Sample]" placeholder videos
npm run dev
```

Remove the placeholder videos again with `npm run db:sample -- --remove`. The sample
script refuses to run unless `DATABASE_URL` points at localhost.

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
| `npm run db:sample` | Local-only placeholder videos for UI work (`-- --remove` deletes them) |
| `npm run db:studio` | Drizzle Studio |

## Routes

| Route | Purpose |
|---|---|
| `/` | Discover: search, editor's picks (when featured), categories, recently added |
| `/browse` | Search and combined filters across the whole library |
| `/categories/[slug]` | The same browse view scoped to one category |
| `/videos/[youtubeId]` | Detail page: YouTube embed, chapters, metadata, related tutorials |
| `/admin` | Editor dashboard: status counts, videos needing review |
| `/admin/videos`, `/new`, `/[id]` | List, create and edit videos (metadata, taxonomy, chapters, resources, status) |
| `/admin/channels` | Creator channels |
| `/admin/taxonomy` | Categories (description, group, order, visibility), tags, DAWs, plugins |
| `/auth/sign-in`, `/auth/sign-up` | Editor sign-in; sign-up only accepts addresses in `EDITOR_EMAILS` |

Browse state lives in the URL (`?q=…&daw=fl-studio&daw=ableton-live&difficulty=beginner&sort=title&page=2`),
so every result list is linkable. Values within one filter are OR-ed; different filters
are AND-ed. Filters are a plain GET form, so they work without JavaScript.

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
    sample-data.ts          Local-only placeholder videos
  components/               Reusable UI (video card, browse view, filters, player)
  proxy.ts                  Redirects signed-out visitors away from /admin
  server/
    db.ts                   Shared connection (server-only)
    auth/                   Neon Auth instance and the editor check (requireEditor)
    admin/                  Admin reads/writes (transactions, duplicate checks)
    catalog/queries.ts      Read queries; take `db` as an argument so tests use PGlite
    catalog/index.ts        Request-time wrappers used by Server Components
  lib/
    search/                 URL filter parsing/serialisation, safe tsquery builder
    taxonomy/               Category seed definitions and controlled vocabularies
    validation/             Zod schemas for videos, chapters, channels
    youtube.ts              Video-ID parsing and official watch/embed URLs
    time.ts, slug.ts        Timestamp and slug helpers
```

## Admin access

Admin pages and every admin server action check the session on the server
(`requireEditor`). The proxy redirect is only a convenience. A user is an editor when:

- they have the `admin` role in Neon Auth (set it in the Neon Console or via the
  Better Auth admin API), **or**
- their email is in `EDITOR_EMAILS` **and** verified.

The email must be verified because Neon Auth's sign-up endpoint is public: anyone
could register an unverified account using an editor's address. Turn on email
verification in Neon Auth, or give editors the `admin` role.

Setup:

1. In the Neon Console, enable Auth on the project/branch that holds the database.
2. Set `NEON_AUTH_BASE_URL`, `NEON_AUTH_COOKIE_SECRET` and `EDITOR_EMAILS` (see `.env.example`).
3. Localhost is trusted by default. Add the production domain under Auth → trusted domains.
4. Sign up at `/auth/sign-up`, verify the email (or set the `admin` role), then sign in.

Without these variables the public site still works, and `/admin` explains that
sign-in is not configured.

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

## Search, rendering and caching

- Search uses Postgres full-text search (`english` configuration, prefix matching) over
  title (highest weight), tags and categories, summary, creator, DAWs and plugins, and
  chapter titles and descriptions. Input is reduced to letters and digits before it
  reaches `to_tsquery`. The document is built per query, which is fine for a curated
  library of hundreds of videos; past that, persist it in an indexed column.
- Next.js Cache Components is enabled. All catalogue reads run at request time
  (`connection()` + `<Suspense>`): editors' changes show up immediately and builds never
  need database access. Once the admin area exists, hot reads can move to `use cache`
  with tag revalidation on save.
- Known limitation: because pages stream, a missing video or category renders the
  not-found page with HTTP 200 (plus `noindex`), and `/browse?category=…` redirects on
  the client. A proxy rule could return real 404/308 status codes later if needed.
- Thumbnails load directly from YouTube (`next/image` with `unoptimized`); they are not
  proxied or re-hosted. Players use the privacy-enhanced `youtube-nocookie.com` embed.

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
