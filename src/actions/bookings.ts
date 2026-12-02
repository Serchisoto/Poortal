'use server'

import { auth } from '@/lib/auth'
import { headers, cookies } from 'next/headers'
import prisma from '@/lib/prisma'
import { sendBookingConfirmation } from '@/lib/email'
import {
  ensureDefaultTicketType,
  getTicketCatalog,
  InventoryError,
  reserveSlotLines,
  type PricedLine,
  type TicketLineInput,
} from '@/lib/tickets'

interface CartItem {
  experienceId: string
  availabilityId: string | null
  providerId: string
  quantity: number
  unitPrice: number
  currency: string
  serviceDate: string
  serviceTime: string | null
  pricingType: 'per_person' | 'per_group' | 'flat_rate'
  /** Desglose por subcategoría. Si falta, `quantity` va a la subcategoría por defecto. */
  lines?: TicketLineInput[]
}

interface CreateBookingInput {
  items: CartItem[]
  guestEmail?: string
  guestName?: string
}

function parseServiceTime(serviceTime: string | null): Date | null {
  if (!serviceTime) return null
  // Already a full ISO string (e.g. "1970-01-01T15:00:00.000Z")
  if (serviceTime.includes('T')) return new Date(serviceTime)
  // Bare time string (e.g. "09:00:00")
  return new Date(`1970-01-01T${serviceTime}Z`)
}

export async function createBookingFromCart({ items, guestEmail, guestName }: CreateBookingInput) {
  if (items.length === 0) return { error: 'empty_cart' as const }

  const experienceIds = items.map((i) => i.experienceId)
  const existingExperiences = await prisma.experiences.findMany({
    where: { id: { in: experienceIds }, status: 'active' },
    select: { id: true, provider_id: true, price_currency: true },
  })
  const expById = new Map(existingExperiences.map((e) => [e.id, e]))
  const foundIds = new Set(existingExperiences.map((e) => e.id))
  const missing = experienceIds.filter((id) => !foundIds.has(id))
  if (missing.length > 0) return { error: 'invalid_experiences' as const }

  const session = await auth.api.getSession({ headers: await headers() })

  let profileId: string

  if (session?.user) {
    const profile = await prisma.profiles.findFirst({
      where: { user_id: session.user.id },
      select: { id: true },
    })
    if (!profile) return { error: 'not_authenticated' as const }
    profileId = profile.id
  } else {
    if (!guestEmail) return { error: 'guest_email_required' as const }

    const email = guestEmail.trim().toLowerCase()
    const existing = await prisma.profiles.findUnique({
      where: { email },
      select: { id: true },
    })

    if (existing) {
      profileId = existing.id
    } else {
      const created = await prisma.profiles.create({
        data: {
          email,
          full_name: guestName?.trim() || null,
          role: 'tourist',
        },
        select: { id: true },
      })
      profileId = created.id
    }
  }

  // Líneas por ítem: si el cliente no manda desglose (flujos legacy), la cantidad
  // va a la primera subcategoría activa. Los precios SIEMPRE salen de la BD.
  const resolvedLines: TicketLineInput[][] = []
  for (const item of items) {
    if (item.lines && item.lines.length > 0) {
      resolvedLines.push(item.lines)
      continue
    }
    await ensureDefaultTicketType(item.experienceId)
    const catalog = await getTicketCatalog(item.experienceId)
    const first = catalog[0]?.subcategories[0]
    if (!first) return { error: 'invalid_experiences' as const }
    resolvedLines.push([{ subcategoryId: first.id, quantity: Math.max(1, item.quantity) }])
  }

  const bookingNumber = `POORTAL-${crypto.randomUUID().substring(0, 8).toUpperCase()}`
  const guestToken = crypto.randomUUID()

  let total = 0
  let firstQuantity = 0
  let booking: { id: string }
  try {
    booking = await prisma.$transaction(async (tx) => {
      const priced: { item: CartItem; lines: PricedLine[]; quantity: number; subtotal: number }[] = []
      for (let i = 0; i < items.length; i++) {
        const r = await reserveSlotLines(tx, {
          experienceId: items[i].experienceId,
          availabilityId: items[i].availabilityId,
          lines: resolvedLines[i],
        })
        priced.push({ item: items[i], ...r })
      }

      const subtotal = priced.reduce((acc, p) => acc + p.subtotal, 0)
      const iva = subtotal * 0.16
      total = subtotal + iva
      firstQuantity = priced[0].quantity

      // Auto-confirm — sin pasarela de pago todavía (F2: Stripe)
      const created = await tx.bookings.create({
        data: {
          booking_number: bookingNumber,
          user_id: profileId,
          guest_email: session?.user ? null : guestEmail?.trim().toLowerCase(),
          guest_token: guestToken,
          status: 'confirmed',
          total_amount: total,
          platform_fee: subtotal * 0.15,
          currency: expById.get(items[0].experienceId)!.price_currency,
        },
        select: { id: true },
      })

      for (const p of priced) {
        const bookingItem = await tx.booking_items.create({
          data: {
            booking_id: created.id,
            experience_id: p.item.experienceId,
            availability_id: p.item.availabilityId,
            provider_id: expById.get(p.item.experienceId)!.provider_id,
            status: 'confirmed',
            quantity: p.quantity,
            unit_price: p.quantity > 0 ? p.subtotal / p.quantity : 0,
            subtotal: p.subtotal,
            service_date: new Date(p.item.serviceDate),
            service_time: parseServiceTime(p.item.serviceTime),
            booking_item_lines: {
              create: p.lines.map((l) => ({
                subcategory_id: l.subcategoryId,
                label: l.label,
                quantity: l.quantity,
                unit_price: l.unitPrice,
              })),
            },
          },
          select: { id: true },
        })

        await tx.tickets.create({
          data: {
            booking_item_id: bookingItem.id,
            user_id: profileId,
            experience_id: p.item.experienceId,
            provider_id: expById.get(p.item.experienceId)!.provider_id,
            qr_code: crypto.randomUUID(),
            status: 'active',
            service_date: new Date(p.item.serviceDate),
            service_time: parseServiceTime(p.item.serviceTime),
            quantity: p.quantity,
          },
        })
      }
      return created
    })
  } catch (err) {
    if (err instanceof InventoryError) return { error: err.code }
    throw err
  }

  if (!session?.user) {
    const cookieStore = await cookies()
    const existing = cookieStore.get('guest_tokens')?.value
    const tokens: string[] = existing ? JSON.parse(existing) : []
    tokens.push(guestToken)
    cookieStore.set('guest_tokens', JSON.stringify(tokens), {
      path: '/',
      maxAge: 60 * 60 * 24 * 365,
      sameSite: 'lax',
    })
  }

  // Send confirmation email
  const toEmail = session?.user?.email ?? guestEmail?.trim().toLowerCase() ?? ''
  const toName = session?.user?.name ?? guestName?.trim() ?? null

  if (toEmail && items.length > 0) {
    // Look up the first experience title for the subject line
    const firstExp = await prisma.experiences.findUnique({
      where: { id: items[0].experienceId },
      select: { title: true },
    })

    await sendBookingConfirmation({
      toEmail,
      toName,
      bookingNumber,
      experienceTitle: firstExp?.title ?? 'tu experiencia',
      serviceDate: items[0].serviceDate,
      serviceTime: items[0].serviceTime,
      people: firstQuantity,
      totalAmount: total,
      currency: items[0].currency,
    })
  }

  return { bookingId: booking.id, guestToken }
}
