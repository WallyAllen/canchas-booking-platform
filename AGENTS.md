# ReservaYa (CanchApp) — Agent Instructions

## Project Overview

Plataforma web responsive para centralizar la reserva de canchas de fútbol 5 en La Plata, Argentina. Sistema de seña online, gestión de horarios en tiempo real, y enfoque en UX premium.

## Tech Stack

| Layer | Technology |
|:------|:-----------|
| Framework | Next.js 14 (App Router) |
| Language | TypeScript (strict mode) |
| Styling | Tailwind CSS + shadcn/ui |
| Database | PostgreSQL via Supabase |
| Auth | Supabase Auth (Google / Facebook) |
| Payments | Mercado Pago API |
| Maps | Leaflet + OpenStreetMap |
| Notifications | Resend (email) |
| Deploy | Vercel (frontend) + Supabase Cloud (backend) |

## Directory Structure

```
src/
├── app/                    # Next.js App Router pages
│   ├── (auth)/             # Auth routes (login, callback)
│   ├── (main)/             # Public routes (home, search, venue, booking)
│   ├── dashboard/          # Venue admin panel
│   ├── admin/              # Platform admin panel
│   └── layout.tsx          # Root layout
├── components/
│   ├── ui/                 # shadcn/ui primitives (DO NOT recreate these)
│   ├── map/                # Map components (Leaflet)
│   ├── booking/            # Booking flow components
│   ├── venue/              # Venue display components
│   ├── dashboard/          # Admin dashboard components
│   └── layout/             # Header, Footer, Sidebar
├── lib/
│   ├── supabase/           # Supabase client & helpers
│   ├── mercadopago/        # Mercado Pago integration
│   ├── notifications/      # Email (Resend), outbox with retry
│   └── utils/              # General utilities (cn, formatters, validators)
├── hooks/                  # Custom React hooks
├── types/                  # TypeScript type definitions
└── styles/                 # Global styles + theme tokens
supabase/
├── migrations/             # Incremental SQL migrations
├── seed.sql                # Test data
└── functions/              # Supabase Edge Functions
```

## Core Coding Conventions

### TypeScript
- Strict mode enabled (`"strict": true` in tsconfig).
- Zero `any` types. Use `unknown` + type guards when type is uncertain.
- Prefer `interface` for object shapes, `type` for unions and intersections.
- Export types from `src/types/` and co-locate component-specific types.

### Naming
- **Files**: `kebab-case.tsx` for components, `camelCase.ts` for utilities.
- **Components**: `PascalCase` — must match the filename stem.
- **Hooks**: `useCamelCase` prefix, co-located in `src/hooks/` or next to their component.
- **Constants**: `UPPER_SNAKE_CASE`.
- **Database columns**: `snake_case` (PostgreSQL convention).

### Imports
- Use `@/` path alias for `src/` imports.
- Order: React/Next → external libs → `@/lib` → `@/components` → `@/hooks` → `@/types` → relative.
- Prefer named exports over default exports (except page components).

### Components
- Keep components < 150 lines. Extract sub-components, hooks, and types when growing.
- Co-locate tests, stories, and sub-components in the same directory when practical.
- Always check `@/components/ui/` for existing shadcn/ui primitives before creating new base components.

### Error Handling
- Use early returns for guard clauses.
- Never swallow errors silently — log on server, show user-friendly message on client.
- Wrap async operations in try/catch with proper error boundaries.

## Commands

```bash
# Development
npm run dev              # Start dev server

# Quality checks
npm run lint             # ESLint (includes jsx-a11y)
npm run type-check       # tsc --noEmit (strict TypeScript)
npm run test             # Unit tests (vitest)

# Build
npm run build            # Production build
```

## Verification Loop

Before declaring any task complete, run this sequence:
1. `npm run type-check` — Zero TypeScript errors.
2. `npm run lint` — Zero lint errors (including accessibility).
3. `npm run test` — All tests pass.
4. `npm run build` — **Mandatory.** `type-check` alone does not catch broken import
   paths, misplaced `"use client"` directives, Server Components with event handlers,
   or pages that construct a Supabase client during static prerender. Every one of
   these has broken this repo's deploy while `type-check` passed.

Pipe long output (`| tail -20`) instead of dumping it whole — it stays in context and
is re-sent on every subsequent turn.

## Scoped Rules

Detailed, context-specific rules are in `.cursor/rules/`:
- `nextjs.mdc` — Next.js App Router, React, Tailwind, shadcn/ui conventions.
- `accessibility.mdc` — WCAG 2.2 AA compliance (mandatory).
- `security.mdc` — OWASP ASVS, injection prevention, auth security.
- `supabase.mdc` — RLS, auth helpers, migrations, Edge Functions.

## Sensitive Zones

These handle money, permissions, or user data. They fail **silently** — the build
passes, tests pass, and the hole stays open. Treat any change here as security-critical:
read the surrounding migrations and callers first, state the invariant you are
preserving, and never delegate the change to a less capable model or tool.

| Path | Invariant at stake |
|:-----|:-------------------|
| `supabase/migrations/` | RLS policies and triggers. A gap here exposes the entire `profiles` table |
| `src/app/api/webhooks/` | Payment confirmation. A silent failure means paid bookings never confirm |
| `src/app/api/booking/create-preference/`, `create-transfer/` | Pricing and deposit calculation |
| `src/lib/booking/policy.ts` | Cancellation refund logic. Money math, and the timezone offset it got wrong once |
| `src/middleware.ts` | The only auth gate for `/dashboard` and `/admin`. Runs on every request; an uncaught throw here 500s the entire site |
| Any file calling `createAdminClient` | Uses `service_role` — bypasses RLS entirely |

Known failure modes already hit in this repo: a `service_role` check against a
PostgREST GUC retired in v9 (silently broke payment confirmation); an RLS insert
policy that never bound `venue_id` to the booking's actual venue (cross-venue review
bombing); and an unprotected `/upgrade` page that let any logged-in user grant
themselves `platform_admin`. All three compiled and passed lint.

## Key Business Rules

- **Seña (deposit)**: 30% minimum of total price, always paid digitally (Mercado Pago).
- **Cancellation > 6h**: Full deposit (seña) refunded in money, no platform credits — the credit system was removed (migration 036).
- **Cancellation < 6h**: Deposit forfeited.
- **Reschedule**: Allowed up to 2h before, no cost.
- **Reviews**: Only from users with a completed booking at that venue.
- **Roles**: `player` (default), `venue_admin` (owns venues), `platform_admin` (manages platform).

## Design Language

- Dark mode primary with green accents (`#22c55e` / Tailwind `green-500`).
- Sports-premium aesthetic: clean, modern, high-contrast.
- 8px spatial rhythm. Mobile-first responsive design.
- Typography: Geist Sans or Inter for UI, system mono for data.
