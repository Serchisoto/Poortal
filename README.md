# Poortal

Concierge digital y marketplace de experiencias turísticas en la Riviera Maya. Conecta a turistas con proveedores locales verificados; Poortal cobra una comisión por reserva.

- **Spec del producto:** [`specs.md`](./specs.md) (estado actual, requisitos, decisiones y roadmap)
- **Roles:** turista (`/`), proveedor (`/provider`), admin (`/admin`)

## Stack

Next.js 16 (App Router) · React 19 · TypeScript · Tailwind 4 + shadcn/ui · Prisma 7 + PostgreSQL · Better Auth · Google Cloud Storage · Resend · Stripe Connect (en construcción) · Zustand · Zod

## Setup local

Requisitos: Node 22+, pnpm 10+, PostgreSQL 15+.

```bash
pnpm install
cp .env.example .env.local      # llena las variables
pnpm db:push                    # crea el schema en tu DB
pnpm db:seed                    # datos de ejemplo
pnpm dev                        # http://localhost:3000
```

Usuarios de prueba y datos extra:

```bash
node scripts/seed-admin.mjs             # crea un admin
node scripts/seed-provider-account.mjs  # crea un proveedor
node scripts/seed-experience.mjs        # crea experiencias
```

### Migraciones de datos

El schema se sincroniza con `pnpm db:push`. Los cambios que necesitan backfill traen un SQL idempotente en `prisma/sql/`; aplícalo una vez por ambiente **antes** de desplegar el código:

```bash
psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/sql/2026-12-f1-ticket-types.sql
```

## Scripts

| Script | Qué hace |
|--------|----------|
| `pnpm dev` | Servidor de desarrollo |
| `pnpm build` | `prisma generate` + build de producción |
| `pnpm typecheck` | Revisión de tipos (`tsc --noEmit`) |
| `pnpm lint` | ESLint |
| `pnpm db:push` / `db:seed` / `db:studio` | Prisma |

## Estructura

```
src/
  app/
    (public)/     # home, categorías, detalle, carrito
    (tourist)/    # checkout, wallet, reservas, perfil
    (provider)/   # portal del proveedor
    (admin)/      # backoffice
    api/          # auth, upload, stripe webhook, etc.
  actions/        # server actions (mutaciones)
  queries/        # lecturas a la DB
  components/     # UI por dominio + ui/ (shadcn)
  lib/            # auth, prisma, gcs, email, stripe, validaciones
  stores/         # Zustand
  generated/      # cliente Prisma (generado)
prisma/           # schema + seed
landing/          # landing estática (Cloudflare Worker)
```

## Flujo de trabajo

- Ramas + PR hacia `main`; no se sube directo a `main`.
- CI (GitHub Actions) corre typecheck y lint en cada PR; ambos bloquean el merge.
- Gestor de paquetes: **pnpm** (`pnpm-lock.yaml`).
