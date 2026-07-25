import prisma from '@/lib/prisma'

export type TicketWithDetails = {
  id: string
  qr_code: string
  status: 'active' | 'used' | 'expired' | 'cancelled'
  service_date: string
  service_time: string | null
  quantity: number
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

function mapTicket(row: any): TicketWithDetails {
  return {
    id: row.id,
    qr_code: row.qr_code,
    status: row.status,
    service_date: row.service_date instanceof Date
      ? row.service_date.toISOString().split('T')[0]
      : String(row.service_date),
    service_time: row.service_time
      ? (typeof row.service_time === 'string'
          ? row.service_time.slice(0, 5)
          : String(row.service_time).slice(0, 5))
      : null,
    quantity: row.quantity,
    created_at: row.created_at instanceof Date ? row.created_at.toISOString() : String(row.created_at),
    experience: {
      id: row.experiences?.id ?? '',
      title: row.experiences?.title ?? '',
      short_description: row.experiences?.short_description ?? null,
      meeting_point: row.experiences?.meeting_point ?? null,
      duration_minutes: row.experiences?.duration_minutes ?? null,
      cover_image_url:
        row.experiences?.experience_images?.find((i: any) => i.is_cover)?.url ??
        row.experiences?.experience_images?.[0]?.url ??
        null,
    },
    provider: row.provider_profiles
      ? { business_name: row.provider_profiles.business_name }
      : null,
  }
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

  // Auth check: must be the profile owner or have the guest token
  const isOwner = opts.profileId && booking.user_id === opts.profileId
  const isGuest = opts.guestToken && booking.guest_token === opts.guestToken
  if (!isOwner && !isGuest) return null

  const tickets = await prisma.tickets.findMany({
    where: { booking_items: { booking_id: bookingId } },
    include: {
      experiences: {
        select: {
          id: true,
          title: true,
          short_description: true,
          meeting_point: true,
          duration_minutes: true,
          experience_images: {
            select: { url: true, is_cover: true },
            orderBy: { sort_order: 'asc' },
            take: 1,
          },
        },
      },
      provider_profiles: {
        select: { business_name: true },
      },
    },
    orderBy: { created_at: 'asc' },
  })

  return {
    id: booking.id,
    booking_number: booking.booking_number,
    status: booking.status,
    total_amount: Number(booking.total_amount),
    currency: booking.currency,
    created_at: booking.created_at instanceof Date
      ? booking.created_at.toISOString()
      : String(booking.created_at),
    tickets: tickets.map(mapTicket),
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

  const results: BookingWithTickets[] = []

  for (const bk of bookings) {
    const tickets = await prisma.tickets.findMany({
      where: { booking_item: { booking_id: bk.id } },
      include: {
        experiences: {
          select: {
            id: true,
            title: true,
            short_description: true,
            meeting_point: true,
            duration_minutes: true,
            experience_images: {
              select: { url: true, is_cover: true },
              orderBy: { sort_order: 'asc' },
              take: 1,
            },
          },
        },
        provider_profiles: { select: { business_name: true } },
      },
    })

    results.push({
      id: bk.id,
      booking_number: bk.booking_number,
      status: bk.status,
      total_amount: Number(bk.total_amount),
      currency: bk.currency,
      created_at: bk.created_at instanceof Date ? bk.created_at.toISOString() : String(bk.created_at),
      tickets: tickets.map(mapTicket),
    })
  }

  return results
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
      guest_token: true,
    },
    orderBy: { created_at: 'desc' },
    take: 20,
  })

  const results: BookingWithTickets[] = []

  for (const bk of bookings) {
    const tickets = await prisma.tickets.findMany({
      where: { booking_item: { booking_id: bk.id } },
      include: {
        experiences: {
          select: {
            id: true,
            title: true,
            short_description: true,
            meeting_point: true,
            duration_minutes: true,
            experience_images: {
              select: { url: true, is_cover: true },
              orderBy: { sort_order: 'asc' },
              take: 1,
            },
          },
        },
        provider_profiles: { select: { business_name: true } },
      },
    })

    results.push({
      id: bk.id,
      booking_number: bk.booking_number,
      status: bk.status,
      total_amount: Number(bk.total_amount),
      currency: bk.currency,
      created_at: bk.created_at instanceof Date ? bk.created_at.toISOString() : String(bk.created_at),
      tickets: tickets.map(mapTicket),
    })
  }

  return results
}
