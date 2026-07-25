import { notFound } from 'next/navigation'
import { cookies, headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { getBookingWithTickets } from '@/queries/wallet'
import prisma from '@/lib/prisma'
import { TicketBoardingPass } from './ticket-boarding-pass'

export const metadata = { title: 'Ticket — Poortal' }

interface Props {
  params: Promise<{ bookingId: string }>
  searchParams: Promise<{ token?: string; confirmed?: string }>
}

export default async function WalletTicketPage({ params, searchParams }: Props) {
  const { bookingId } = await params
  const { token, confirmed } = await searchParams

  const session = await auth.api.getSession({ headers: await headers() })
  const cookieStore = await cookies()

  let profileId: string | undefined
  let guestToken: string | undefined = token

  if (session?.user) {
    const profile = await prisma.profiles.findFirst({
      where: { user_id: session.user.id },
      select: { id: true },
    })
    profileId = profile?.id
  }

  // Fall back to cookie-stored tokens if no URL token and no session
  if (!guestToken && !profileId) {
    const raw = cookieStore.get('guest_tokens')?.value
    const tokens: string[] = raw ? JSON.parse(raw) : []
    // Try each stored token until we find one that works
    guestToken = tokens[tokens.length - 1]
  }

  const booking = await getBookingWithTickets(bookingId, { profileId, guestToken })

  if (!booking) notFound()

  return (
    <TicketBoardingPass
      booking={booking}
      isJustConfirmed={confirmed === '1'}
    />
  )
}
