'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { z } from 'zod'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import { syncExperienceFromPrice } from '@/lib/tickets'

export type TicketActionResult = { success?: string; error?: string }

async function getCurrentProviderId(): Promise<string | null> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return null
  const profile = await prisma.profiles.findFirst({
    where: { user_id: session.user.id },
    select: { id: true },
  })
  if (!profile) return null
  const provider = await prisma.provider_profiles.findFirst({
    where: { user_id: profile.id },
    select: { id: true },
  })
  return provider?.id ?? null
}

async function ownsExperience(experienceId: string): Promise<boolean> {
  const providerId = await getCurrentProviderId()
  if (!providerId) return false
  const n = await prisma.experiences.count({ where: { id: experienceId, provider_id: providerId } })
  return n === 1
}

async function experienceOfType(typeId: string) {
  const t = await prisma.ticket_types.findUnique({ where: { id: typeId }, select: { experience_id: true } })
  return t?.experience_id ?? null
}

async function experienceOfSubcategory(subId: string) {
  const s = await prisma.ticket_subcategories.findUnique({
    where: { id: subId },
    select: { ticket_types: { select: { experience_id: true } } },
  })
  return s?.ticket_types.experience_id ?? null
}

function revalidate(experienceId: string) {
  revalidatePath(`/provider/experiences/${experienceId}/edit`)
  revalidatePath(`/experience/${experienceId}`)
  revalidatePath(`/experience/${experienceId}/book`)
}

const optionalText = z
  .string()
  .trim()
  .max(500)
  .optional()
  .transform((v) => (v ? v : null))

const typeSchema = z.object({
  name_es: z.string().trim().min(1, 'El nombre es requerido').max(80),
  name_en: optionalText,
  description_es: optionalText,
  description_en: optionalText,
  sort_order: z.coerce.number().int().min(0).default(0),
})

const optionalInt = z
  .union([z.literal(''), z.coerce.number().int().min(0)])
  .optional()
  .transform((v) => (v === '' || v === undefined ? null : v))

const subcategorySchema = z
  .object({
    name_es: z.string().trim().min(1, 'El nombre es requerido').max(80),
    name_en: optionalText,
    base_price: z.coerce.number().min(0, 'El precio no puede ser negativo'),
    min_age: optionalInt,
    max_age: optionalInt,
    min_per_order: z.coerce.number().int().min(0).default(0),
    max_per_order: optionalInt,
    sort_order: z.coerce.number().int().min(0).default(0),
  })
  .refine((d) => d.min_age == null || d.max_age == null || d.min_age <= d.max_age, {
    message: 'La edad mínima no puede ser mayor que la máxima',
  })
  .refine((d) => d.max_per_order == null || d.max_per_order >= Math.max(1, d.min_per_order), {
    message: 'El máximo por orden debe ser mayor o igual al mínimo',
  })

export async function upsertTicketTypeAction(
  experienceId: string,
  typeId: string | null,
  input: z.input<typeof typeSchema>
): Promise<TicketActionResult> {
  if (!(await ownsExperience(experienceId))) return { error: 'No autorizado.' }
  if (typeId && (await experienceOfType(typeId)) !== experienceId) return { error: 'No autorizado.' }

  const parsed = typeSchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }

  if (typeId) {
    await prisma.ticket_types.update({ where: { id: typeId }, data: { ...parsed.data, updated_at: new Date() } })
  } else {
    await prisma.ticket_types.create({ data: { ...parsed.data, experience_id: experienceId } })
  }
  revalidate(experienceId)
  return { success: typeId ? 'Tipo actualizado.' : 'Tipo creado.' }
}

export async function deleteTicketTypeAction(typeId: string): Promise<TicketActionResult> {
  const experienceId = await experienceOfType(typeId)
  if (!experienceId || !(await ownsExperience(experienceId))) return { error: 'No autorizado.' }

  const active = await prisma.ticket_types.count({ where: { experience_id: experienceId, is_active: true } })
  if (active <= 1) return { error: 'La experiencia debe tener al menos un tipo de boleto.' }

  const sold = await prisma.booking_item_lines.count({
    where: { ticket_subcategories: { ticket_type_id: typeId } },
  })
  if (sold > 0) {
    // Con ventas: se desactiva para conservar el historial
    await prisma.$transaction([
      prisma.ticket_types.update({ where: { id: typeId }, data: { is_active: false, updated_at: new Date() } }),
      prisma.ticket_subcategories.updateMany({ where: { ticket_type_id: typeId }, data: { is_active: false } }),
    ])
  } else {
    await prisma.ticket_types.delete({ where: { id: typeId } })
  }
  await syncExperienceFromPrice(experienceId)
  revalidate(experienceId)
  return { success: 'Tipo eliminado.' }
}

export async function upsertTicketSubcategoryAction(
  typeId: string,
  subId: string | null,
  input: z.input<typeof subcategorySchema>
): Promise<TicketActionResult> {
  const experienceId = await experienceOfType(typeId)
  if (!experienceId || !(await ownsExperience(experienceId))) return { error: 'No autorizado.' }
  if (subId && (await experienceOfSubcategory(subId)) !== experienceId) return { error: 'No autorizado.' }

  const parsed = subcategorySchema.safeParse(input)
  if (!parsed.success) return { error: parsed.error.issues[0].message }

  if (subId) {
    await prisma.ticket_subcategories.update({
      where: { id: subId },
      data: { ...parsed.data, updated_at: new Date() },
    })
  } else {
    await prisma.ticket_subcategories.create({ data: { ...parsed.data, ticket_type_id: typeId } })
  }
  await syncExperienceFromPrice(experienceId)
  revalidate(experienceId)
  return { success: subId ? 'Boleto actualizado.' : 'Boleto creado.' }
}

export async function deleteTicketSubcategoryAction(subId: string): Promise<TicketActionResult> {
  const experienceId = await experienceOfSubcategory(subId)
  if (!experienceId || !(await ownsExperience(experienceId))) return { error: 'No autorizado.' }

  const active = await prisma.ticket_subcategories.count({
    where: { is_active: true, ticket_types: { experience_id: experienceId, is_active: true } },
  })
  if (active <= 1) return { error: 'La experiencia debe tener al menos un boleto.' }

  const sold = await prisma.booking_item_lines.count({ where: { subcategory_id: subId } })
  if (sold > 0) {
    await prisma.ticket_subcategories.update({
      where: { id: subId },
      data: { is_active: false, updated_at: new Date() },
    })
  } else {
    await prisma.ticket_subcategories.delete({ where: { id: subId } })
  }
  await syncExperienceFromPrice(experienceId)
  revalidate(experienceId)
  return { success: 'Boleto eliminado.' }
}

const inventorySchema = z.array(
  z.object({
    subcategoryId: z.string().uuid(),
    stock: z.number().int().min(0).nullable(),
    priceOverride: z.number().min(0).nullable(),
  })
)

/** Stock y precio por subcategoría para un slot. stock y precio null = sin límite propio / precio base. */
export async function setSlotInventoryAction(
  availabilityId: string,
  entries: z.input<typeof inventorySchema>
): Promise<TicketActionResult> {
  const slot = await prisma.experience_availability.findUnique({
    where: { id: availabilityId },
    select: { experience_id: true },
  })
  if (!slot || !(await ownsExperience(slot.experience_id))) return { error: 'No autorizado.' }

  const parsed = inventorySchema.safeParse(entries)
  if (!parsed.success) return { error: 'Datos de inventario inválidos.' }

  const validSubs = await prisma.ticket_subcategories.count({
    where: {
      id: { in: parsed.data.map((e) => e.subcategoryId) },
      ticket_types: { experience_id: slot.experience_id },
    },
  })
  if (validSubs !== new Set(parsed.data.map((e) => e.subcategoryId)).size) return { error: 'No autorizado.' }

  const existing = await prisma.slot_inventory.findMany({
    where: { availability_id: availabilityId },
    select: { subcategory_id: true, booked: true },
  })
  const bookedBySub = new Map(existing.map((e) => [e.subcategory_id, e.booked]))

  for (const e of parsed.data) {
    const booked = bookedBySub.get(e.subcategoryId) ?? 0
    if (e.stock != null && e.stock < booked) {
      return { error: `No puedes poner menos stock (${e.stock}) que boletos vendidos (${booked}).` }
    }
  }

  await prisma.$transaction(
    parsed.data.map((e) => {
      const hasBooked = (bookedBySub.get(e.subcategoryId) ?? 0) > 0
      if (e.stock == null && e.priceOverride == null && !hasBooked) {
        return prisma.slot_inventory.deleteMany({
          where: { availability_id: availabilityId, subcategory_id: e.subcategoryId },
        })
      }
      return prisma.slot_inventory.upsert({
        where: { availability_id_subcategory_id: { availability_id: availabilityId, subcategory_id: e.subcategoryId } },
        create: {
          availability_id: availabilityId,
          subcategory_id: e.subcategoryId,
          stock: e.stock,
          price_override: e.priceOverride,
        },
        update: { stock: e.stock, price_override: e.priceOverride, updated_at: new Date() },
      })
    })
  )

  revalidate(slot.experience_id)
  return { success: 'Inventario actualizado.' }
}
