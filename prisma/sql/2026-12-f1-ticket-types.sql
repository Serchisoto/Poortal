-- F1 — Boletos jerárquicos tipo cine (specs.md §5.3)
-- Idempotente. Aplicar en una transacción ANTES de desplegar el código de F1:
--   psql "$DATABASE_URL" -v ON_ERROR_STOP=1 -1 -f prisma/sql/2026-12-f1-ticket-types.sql
-- (Alternativa: `pnpm db:push` crea las tablas, y luego correr solo la sección BACKFILL.)

-- ── Tablas ──────────────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS ticket_types (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  experience_id  uuid NOT NULL REFERENCES experiences(id) ON DELETE CASCADE,
  name_es        text NOT NULL,
  name_en        text,
  description_es text,
  description_en text,
  sort_order     integer NOT NULL DEFAULT 0,
  is_active      boolean NOT NULL DEFAULT true,
  created_at     timestamptz(6) NOT NULL DEFAULT now(),
  updated_at     timestamptz(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ticket_types_experience ON ticket_types(experience_id);

CREATE TABLE IF NOT EXISTS ticket_subcategories (
  id             uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_type_id uuid NOT NULL REFERENCES ticket_types(id) ON DELETE CASCADE,
  name_es        text NOT NULL,
  name_en        text,
  base_price     decimal(10,2) NOT NULL,
  min_age        integer,
  max_age        integer,
  min_per_order  integer NOT NULL DEFAULT 0,
  max_per_order  integer,
  sort_order     integer NOT NULL DEFAULT 0,
  is_active      boolean NOT NULL DEFAULT true,
  created_at     timestamptz(6) NOT NULL DEFAULT now(),
  updated_at     timestamptz(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_ticket_subcategories_type ON ticket_subcategories(ticket_type_id);

CREATE TABLE IF NOT EXISTS slot_inventory (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  availability_id uuid NOT NULL REFERENCES experience_availability(id) ON DELETE CASCADE,
  subcategory_id  uuid NOT NULL REFERENCES ticket_subcategories(id) ON DELETE CASCADE,
  stock           integer,
  booked          integer NOT NULL DEFAULT 0,
  price_override  decimal(10,2),
  created_at      timestamptz(6) NOT NULL DEFAULT now(),
  updated_at      timestamptz(6) NOT NULL DEFAULT now()
);
CREATE UNIQUE INDEX IF NOT EXISTS uq_slot_inventory ON slot_inventory(availability_id, subcategory_id);

CREATE TABLE IF NOT EXISTS booking_item_lines (
  id              uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  booking_item_id uuid NOT NULL REFERENCES booking_items(id) ON DELETE CASCADE,
  subcategory_id  uuid NOT NULL REFERENCES ticket_subcategories(id),
  label           text NOT NULL,
  quantity        integer NOT NULL,
  unit_price      decimal(10,2) NOT NULL,
  created_at      timestamptz(6) NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_booking_item_lines_item ON booking_item_lines(booking_item_id);

-- ── BACKFILL ────────────────────────────────────────────────────────────────
-- 1) Tipo "General" + una subcategoría con el precio actual, por experiencia sin tipos
WITH missing AS (
  SELECT e.id, e.price_amount, e.pricing_type
  FROM experiences e
  WHERE NOT EXISTS (SELECT 1 FROM ticket_types t WHERE t.experience_id = e.id)
), new_types AS (
  INSERT INTO ticket_types (experience_id, name_es, name_en)
  SELECT id, 'General', 'General' FROM missing
  RETURNING id, experience_id
)
INSERT INTO ticket_subcategories (ticket_type_id, name_es, name_en, base_price, max_per_order)
SELECT nt.id,
       CASE m.pricing_type WHEN 'per_group' THEN 'Grupo' WHEN 'flat_rate' THEN 'Reservación' ELSE 'Persona' END,
       CASE m.pricing_type WHEN 'per_group' THEN 'Group' WHEN 'flat_rate' THEN 'Booking' ELSE 'Person' END,
       m.price_amount,
       CASE WHEN m.pricing_type IN ('per_group', 'flat_rate') THEN 1 ELSE NULL END
FROM new_types nt JOIN missing m ON m.id = nt.experience_id;

-- Subcategoría por defecto de cada experiencia (la primera)
CREATE TEMP TABLE f1_default_sub ON COMMIT DROP AS
SELECT DISTINCT ON (t.experience_id) t.experience_id, s.id AS subcategory_id
FROM ticket_types t JOIN ticket_subcategories s ON s.ticket_type_id = t.id
ORDER BY t.experience_id, t.sort_order, t.created_at, s.sort_order, s.created_at;

-- 2) Precio especial por slot (legacy) → precio por boleto en el slot; y cupo vendido actual
INSERT INTO slot_inventory (availability_id, subcategory_id, booked, price_override)
SELECT a.id, d.subcategory_id, a.booked_spots, a.price_override
FROM experience_availability a
JOIN f1_default_sub d ON d.experience_id = a.experience_id
WHERE a.price_override IS NOT NULL OR a.booked_spots > 0
ON CONFLICT (availability_id, subcategory_id) DO NOTHING;

-- 3) Desglose de reservas existentes (para liberar cupo correctamente al cancelar)
INSERT INTO booking_item_lines (booking_item_id, subcategory_id, label, quantity, unit_price)
SELECT bi.id, d.subcategory_id, 'General', bi.quantity, bi.unit_price
FROM booking_items bi
JOIN f1_default_sub d ON d.experience_id = bi.experience_id
WHERE NOT EXISTS (SELECT 1 FROM booking_item_lines l WHERE l.booking_item_id = bi.id);
