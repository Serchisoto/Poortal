import prisma from '@/lib/prisma'

export type TicketWithDetails = {
  id: string
  qr_code: string
  status: 'active' | 'used' | 'expired' | 'cancelled'
  service_date: string
  service_time: string | null
  quantity: number
  /** Desglose por boleto, p. ej. "2 × Adulto, 1 × Niño" */
  breakdown: string | null
  created_at: string
  experience: {
    id: string
    title: string
    short_description: string | null
    meeting_point: string | null
    duration_minutes: number | null
    cover_image_url: string | null
  }
  provider: {
    business_name: string
  } | null
}

export type BookingWithTickets = {
  id: string
  booking_number: string
  status: string
  total_amount: number
  currency: string
  created_at: string
  tickets: TicketWithDetails[]
}

// Use raw SQL to avoid Prisma runtime model limitations
type TicketRow = {
  id: string
  qr_code: string
  status: TicketWithDetails['status']
  service_date: Date | string | null
  service_time: Date | string | null
  quantity: number | bigint
  created_at: Date | string
  exp_id: string | null
  exp_title: string | null
  exp_short_desc: string | null
  exp_meeting: string | null
  exp_duration: number | null
  cover_url: string | null
  provider_name: string | null
  breakdown: string | null
}

async function fetchTicketsForBooking(bookingId: string): Promise<TicketWithDetails[]> {
  const rows = await prisma.$queryRaw<TicketRow[]>`
    SELECT
      t.id, t.qr_code, t.status, t.service_date, t.service_time,
      t.quantity, t.created_at,
      e.id        AS exp_id,
      e.title     AS exp_title,
      e.short_description AS exp_short_desc,
      e.meeting_point     AS exp_meeting,
      e.duration_minutes  AS exp_duration,
      (
        SELECT url FROM experience_images
        WHERE experience_id = e.id
        ORDER BY is_cover DESC, sort_order ASC
        LIMIT 1
      ) AS cover_url,
      pp.business_name    AS provider_name,
      (
        SELECT string_agg(l.quantity || ' × ' || l.label, ', ' ORDER BY l.created_at)
        FROM booking_item_lines l
        WHERE l.booking_item_id = bi.id
      ) AS breakdown
    FROM tickets t
    JOIN booking_items bi ON bi.id = t.booking_item_id
    JOIN experiences e ON e.id = t.experience_id
    LEFT JOIN provider_profiles pp ON pp.id = t.provider_id
    WHERE bi.booking_id = ${bookingId}
    ORDER BY t.created_at ASC
  `

  return rows.map((r) => ({
    id: r.id,
    qr_code: r.qr_code,
    status: r.status,
    service_date:
      r.service_date instanceof Date
        ? r.service_date.toISOString().split('T')[0]
        : String(r.service_date ?? '').slice(0, 10),
    service_time: r.service_time ? String(r.service_time).slice(0, 5) : null,
    quantity: Number(r.quantity),
    created_at:
      r.created_at instanceof Date ? r.created_at.toISOString() : String(r.created_at),
    experience: {
      id: r.exp_id ?? '',
      title: r.exp_title ?? '',
      short_description: r.exp_short_desc ?? null,
      meeting_point: r.exp_meeting ?? null,
      duration_minutes: r.exp_duration ? Number(r.exp_duration) : null,
      cover_image_url: r.cover_url ?? null,
    },
    provider: r.provider_name ? { business_name: r.provider_name } : null,
    breakdown: r.breakdown ?? null,
  }))
}

export async function getBookingWithTickets(
  bookingId: string,
  opts: { profileId?: string; guestToken?: string }
): Promise<BookingWithTickets | null> {
  const booking = await prisma.bookings.findUnique({
    where: { id: bookingId },
    select: {
      id: true,
      booking_number: true,
      status: true,
      total_amount: true,
      currency: true,
      created_at: true,
      user_id: true,
      guest_token: true,
    },
  })

  if (!booking) return null

  // Auth: must be the owner or hold the guest token
  const isOwner = opts.profileId && booking.user_id === opts.profileId
  const isGuest = opts.guestToken && booking.guest_token === opts.guestToken
  if (!isOwner && !isGuest) return null

  const tickets = await fetchTicketsForBooking(bookingId)

  return {
    id: booking.id,
    booking_number: booking.booking_number,
    status: booking.status,
    total_amount: Number(booking.total_amount),
    currency: booking.currency,
    created_at:
      booking.created_at instanceof Date
        ? booking.created_at.toISOString()
        : String(booking.created_at),
    tickets,
  }
}

export async function getBookingsByProfile(profileId: string): Promise<BookingWithTickets[]> {
  const bookings = await prisma.bookings.findMany({
    where: { user_id: profileId },
    select: {
      id: true,
      booking_number: true,
      status: true,
      total_amount: true,
      currency: true,
      created_at: true,
    },
    orderBy: { created_at: 'desc' },
    take: 20,
  })

  return Promise.all(
    bookings.map(async (bk) => ({
      id: bk.id,
      booking_number: bk.booking_number,
      status: bk.status,
      total_amount: Number(bk.total_amount),
      currency: bk.currency,
      created_at:
        bk.created_at instanceof Date ? bk.created_at.toISOString() : String(bk.created_at),
      tickets: await fetchTicketsForBooking(bk.id),
    }))
  )
}

export async function getBookingsByGuestTokens(tokens: string[]): Promise<BookingWithTickets[]> {
  if (!tokens.length) return []

  const bookings = await prisma.bookings.findMany({
    where: { guest_token: { in: tokens } },
    select: {
      id: true,
      booking_number: true,
      status: true,
      total_amount: true,
      currency: true,
      created_at: true,
    },
    orderBy: { created_at: 'desc' },
    take: 20,
  })

  return Promise.all(
    bookings.map(async (bk) => ({
      id: bk.id,
      booking_number: bk.booking_number,
      status: bk.status,
      total_amount: Number(bk.total_amount),
      currency: bk.currency,
      created_at:
        bk.created_at instanceof Date ? bk.created_at.toISOString() : String(bk.created_at),
      tickets: await fetchTicketsForBooking(bk.id),
    }))
  )
}
