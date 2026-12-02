import prisma from '@/lib/prisma'
import type { Prisma } from '@/generated/prisma/client'

/**
 * Boletos jerárquicos (specs.md §5.3):
 * Experiencia → Tipo de boleto → Subcategoría → precio y stock por slot.
 *
 * Capacidad (las dos se respetan):
 *  - Cupo del slot: experience_availability.total_spots (compartido por todas las subcategorías)
 *  - Stock por subcategoría: slot_inventory.stock (opcional; null o sin fila = sin límite propio)
 * Precio por subcategoría en un slot: slot_inventory.price_override ?? ticket_subcategories.base_price
 */

export type TicketSubcategoryDTO = {
  id: string
  name_es: string
  name_en: string | null
  base_price: number
  min_age: number | null
  max_age: number | null
  min_per_order: number
  max_per_order: number | null
  sort_order: number
}

export type TicketTypeDTO = {
  id: string
  name_es: string
  name_en: string | null
  description_es: string | null
  description_en: string | null
  sort_order: number
  subcategories: TicketSubcategoryDTO[]
}

export type SlotOptionDTO = {
  subcategoryId: string
  price: number
  /** null = sin límite propio (solo aplica el cupo del slot) */
  remaining: number | null
}

export type SlotWithOptionsDTO = {
  id: string
  experience_id: string
  date: string
  start_time: string
  end_time: string | null
  total_spots: number
  booked_spots: number
  /** @deprecated usar options[].price */
  price_override: number | null
  is_blocked: boolean
  remaining: number
  options: SlotOptionDTO[]
}

export type TicketLineInput = { subcategoryId: string; quantity: number }

type Db = Prisma.TransactionClient | typeof prisma

const DEFAULT_NAMES: Record<string, { type: [string, string]; sub: [string, string]; max?: number }> = {
  per_person: { type: ['General', 'General'], sub: ['Persona', 'Person'] },
  per_group: { type: ['General', 'General'], sub: ['Grupo', 'Group'], max: 1 },
  flat_rate: { type: ['General', 'General'], sub: ['Reservación', 'Booking'], max: 1 },
}

/**
 * Crea el tipo "General" con una subcategoría que hereda price_amount, si la
 * experiencia todavía no tiene tipos. Idempotente; permite migrar en caliente
 * las experiencias creadas antes de F1.
 */
export async function ensureDefaultTicketType(experienceId: string) {
  const count = await prisma.ticket_types.count({ where: { experience_id: experienceId } })
  if (count > 0) return

  await prisma.$transaction(async (tx) => {
    // Evita crear dos "General" con requests concurrentes
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtext(${experienceId}))`
    const again = await tx.ticket_types.count({ where: { experience_id: experienceId } })
    if (again > 0) return

    const exp = await tx.experiences.findUnique({
      where: { id: experienceId },
      select: { price_amount: true, pricing_type: true },
    })
    if (!exp) return

    const names = DEFAULT_NAMES[exp.pricing_type] ?? DEFAULT_NAMES.per_person
    await tx.ticket_types.create({
      data: {
        experience_id: experienceId,
        name_es: names.type[0],
        name_en: names.type[1],
        ticket_subcategories: {
          create: {
            name_es: names.sub[0],
            name_en: names.sub[1],
            base_price: exp.price_amount,
            max_per_order: names.max ?? null,
          },
        },
      },
    })
  })
}

function toSubDTO(s: {
  id: string
  name_es: string
  name_en: string | null
  base_price: Prisma.Decimal
  min_age: number | null
  max_age: number | null
  min_per_order: number
  max_per_order: number | null
  sort_order: number
}): TicketSubcategoryDTO {
  return {
    id: s.id,
    name_es: s.name_es,
    name_en: s.name_en,
    base_price: Number(s.base_price),
    min_age: s.min_age,
    max_age: s.max_age,
    min_per_order: s.min_per_order,
    max_per_order: s.max_per_order,
    sort_order: s.sort_order,
  }
}

/** Catálogo activo de tipos y subcategorías (crea el default si no existe). */
export async function getTicketCatalog(
  experienceId: string,
  opts: { includeInactive?: boolean } = {}
): Promise<TicketTypeDTO[]> {
  await ensureDefaultTicketType(experienceId)
  const activeOnly = !opts.includeInactive
  const types = await prisma.ticket_types.findMany({
    where: { experience_id: experienceId, ...(activeOnly ? { is_active: true } : {}) },
    orderBy: [{ sort_order: 'asc' }, { created_at: 'asc' }],
    include: {
      ticket_subcategories: {
        where: activeOnly ? { is_active: true } : {},
        orderBy: [{ sort_order: 'asc' }, { created_at: 'asc' }],
      },
    },
  })
  return types.map((t) => ({
    id: t.id,
    name_es: t.name_es,
    name_en: t.name_en,
    description_es: t.description_es,
    description_en: t.description_en,
    sort_order: t.sort_order,
    subcategories: t.ticket_subcategories.map(toSubDTO),
  }))
}

/** Precio mínimo activo ("desde") para mostrar en listados. */
export async function syncExperienceFromPrice(experienceId: string, db: Db = prisma) {
  const min = await db.ticket_subcategories.aggregate({
    where: { is_active: true, ticket_types: { experience_id: experienceId, is_active: true } },
    _min: { base_price: true },
  })
  if (min._min.base_price != null) {
    await db.experiences.update({
      where: { id: experienceId },
      data: { price_amount: min._min.base_price },
    })
  }
}

/** Slots futuros con precio y disponibilidad por subcategoría. */
export async function getSlotsWithOptions(
  experienceId: string,
  fromDate?: string
): Promise<SlotWithOptionsDTO[]> {
  const catalog = await getTicketCatalog(experienceId)
  const subs = catalog.flatMap((t) => t.subcategories)
  const today = fromDate || new Date().toISOString().split('T')[0]

  const rows = await prisma.experience_availability.findMany({
    where: { experience_id: experienceId, is_blocked: false, date: { gte: new Date(today) } },
    orderBy: [{ date: 'asc' }, { start_time: 'asc' }],
    include: { slot_inventory: true },
  })

  return rows.map((r) => {
    const slotRemaining = Math.max(0, r.total_spots - r.booked_spots)
    const inv = new Map(r.slot_inventory.map((i) => [i.subcategory_id, i]))
    return {
      id: r.id,
      experience_id: r.experience_id,
      date: r.date.toISOString().split('T')[0],
      start_time: r.start_time?.toISOString() ?? '',
      end_time: r.end_time?.toISOString() ?? null,
      total_spots: r.total_spots,
      booked_spots: r.booked_spots,
      price_override: r.price_override ? Number(r.price_override) : null,
      is_blocked: r.is_blocked,
      remaining: slotRemaining,
      options: subs.map((s) => {
        const row = inv.get(s.id)
        const own = row?.stock != null ? Math.max(0, row.stock - row.booked) : null
        return {
          subcategoryId: s.id,
          price: row?.price_override != null ? Number(row.price_override) : s.base_price,
          remaining: own == null ? null : Math.min(own, slotRemaining),
        }
      }),
    }
  })
}

export class InventoryError extends Error {
  constructor(public code: 'invalid_lines' | 'slot_unavailable' | 'sold_out' | 'order_limits') {
    super(code)
  }
}

export type PricedLine = {
  subcategoryId: string
  label: string
  quantity: number
  unitPrice: number
}

/**
 * Valida las líneas, calcula precios desde la BD y reserva cupo de forma atómica
 * (updates condicionales: no hay sobreventa bajo concurrencia).
 * Debe llamarse dentro de una transacción.
 */
export async function reserveSlotLines(
  tx: Prisma.TransactionClient,
  params: { experienceId: string; availabilityId: string | null; lines: TicketLineInput[] }
): Promise<{ lines: PricedLine[]; quantity: number; subtotal: number }> {
  const { experienceId, availabilityId } = params
  const merged = new Map<string, number>()
  for (const l of params.lines) {
    if (!Number.isInteger(l.quantity) || l.quantity < 0) throw new InventoryError('invalid_lines')
    if (l.quantity > 0) merged.set(l.subcategoryId, (merged.get(l.subcategoryId) ?? 0) + l.quantity)
  }
  if (merged.size === 0) throw new InventoryError('invalid_lines')

  const subs = await tx.ticket_subcategories.findMany({
    where: {
      id: { in: [...merged.keys()] },
      is_active: true,
      ticket_types: { experience_id: experienceId, is_active: true },
    },
    include: { ticket_types: { select: { name_es: true } } },
  })
  if (subs.length !== merged.size) throw new InventoryError('invalid_lines')

  for (const s of subs) {
    const q = merged.get(s.id)!
    if (q < s.min_per_order || (s.max_per_order != null && q > s.max_per_order)) {
      throw new InventoryError('order_limits')
    }
  }

  const quantity = [...merged.values()].reduce((a, b) => a + b, 0)
  let inventory = new Map<string, { stock: number | null; price_override: Prisma.Decimal | null }>()

  if (availabilityId) {
    // Cupo compartido del slot
    const slotUpdated = await tx.$executeRaw`
      UPDATE experience_availability
      SET booked_spots = booked_spots + ${quantity}, updated_at = now()
      WHERE id = ${availabilityId}::uuid
        AND experience_id = ${experienceId}::uuid
        AND is_blocked = false
        AND booked_spots + ${quantity} <= total_spots
    `
    if (slotUpdated !== 1) {
      const exists = await tx.experience_availability.count({
        where: { id: availabilityId, experience_id: experienceId, is_blocked: false },
      })
      throw new InventoryError(exists ? 'sold_out' : 'slot_unavailable')
    }

    // Contador por subcategoría (siempre) + stock propio si existe. Upsert condicional:
    // 0 filas afectadas = sin stock suficiente.
    for (const [subId, q] of merged) {
      const n = await tx.$executeRaw`
        INSERT INTO slot_inventory (availability_id, subcategory_id, booked)
        VALUES (${availabilityId}::uuid, ${subId}::uuid, ${q})
        ON CONFLICT (availability_id, subcategory_id) DO UPDATE
          SET booked = slot_inventory.booked + EXCLUDED.booked, updated_at = now()
          WHERE slot_inventory.stock IS NULL OR slot_inventory.booked + EXCLUDED.booked <= slot_inventory.stock
      `
      if (n !== 1) throw new InventoryError('sold_out')
    }

    const rows = await tx.slot_inventory.findMany({
      where: { availability_id: availabilityId, subcategory_id: { in: [...merged.keys()] } },
      select: { subcategory_id: true, stock: true, price_override: true },
    })
    inventory = new Map(rows.map((r) => [r.subcategory_id, r]))
  }

  const lines: PricedLine[] = subs.map((s) => {
    const inv = inventory.get(s.id)
    const price = inv?.price_override != null ? Number(inv.price_override) : Number(s.base_price)
    const label =
      s.ticket_types.name_es === 'General' ? s.name_es : `${s.ticket_types.name_es} · ${s.name_es}`
    return { subcategoryId: s.id, label, quantity: merged.get(s.id)!, unitPrice: price }
  })
  const subtotal = lines.reduce((acc, l) => acc + l.unitPrice * l.quantity, 0)
  return { lines, quantity, subtotal }
}

/** Libera cupo de un booking_item (rechazo, cancelación, expiración). */
export async function releaseBookingItemInventory(tx: Prisma.TransactionClient, bookingItemId: string) {
  const item = await tx.booking_items.findUnique({
    where: { id: bookingItemId },
    select: { availability_id: true, quantity: true, booking_item_lines: true },
  })
  if (!item?.availability_id) return
  await tx.$executeRaw`
    UPDATE experience_availability
    SET booked_spots = GREATEST(0, booked_spots - ${item.quantity}), updated_at = now()
    WHERE id = ${item.availability_id}::uuid
  `
  for (const l of item.booking_item_lines) {
    await tx.$executeRaw`
      UPDATE slot_inventory
      SET booked = GREATEST(0, booked - ${l.quantity}), updated_at = now()
      WHERE availability_id = ${item.availability_id}::uuid AND subcategory_id = ${l.subcategory_id}::uuid
    `
  }
}

/** "2 × Adulto, 1 × Niño" a partir del desglose; null si no hay líneas. */
export function formatTicketLines(lines: { label: string; quantity: number }[] | null | undefined): string | null {
  if (!lines || lines.length === 0) return null
  return lines.map((l) => `${l.quantity} × ${l.label}`).join(', ')
}

export type ChecklistItem = { key: string; label: string; done: boolean; step: number }

/** Requisitos para enviar una experiencia a revisión (wizard, paso 6). */
export async function getExperienceChecklist(experienceId: string): Promise<ChecklistItem[]> {
  const today = new Date(new Date().toISOString().split('T')[0])
  const [exp, images, subs, slots] = await Promise.all([
    prisma.experiences.findUnique({
      where: { id: experienceId },
      select: { title: true, description: true, meeting_point: true, category_id: true, destination_id: true },
    }),
    prisma.experience_images.count({ where: { experience_id: experienceId } }),
    prisma.ticket_subcategories.count({
      where: { is_active: true, ticket_types: { experience_id: experienceId, is_active: true } },
    }),
    prisma.experience_availability.count({
      where: { experience_id: experienceId, is_blocked: false, date: { gte: today } },
    }),
  ])
  return [
    { key: 'basics', label: 'Datos básicos', done: !!exp?.title && !!exp?.description && !!exp?.category_id && !!exp?.destination_id, step: 1 },
    { key: 'photos', label: 'Al menos una foto', done: images > 0, step: 2 },
    { key: 'meeting', label: 'Punto de encuentro', done: !!exp?.meeting_point?.trim(), step: 3 },
    { key: 'tickets', label: 'Al menos un boleto', done: subs > 0, step: 4 },
    { key: 'slots', label: 'Al menos un horario futuro', done: slots > 0, step: 5 },
  ]
}
