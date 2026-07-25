import { cookies } from 'next/headers'
import Link from 'next/link'
import Image from 'next/image'
import { auth } from '@/lib/auth'
import { headers } from 'next/headers'
import { getBookingsByProfile, getBookingsByGuestTokens, type BookingWithTickets } from '@/queries/wallet'
import prisma from '@/lib/prisma'
import { ROUTES } from '@/lib/constants'
import { Wallet, ChevronRight, Clock, CheckCircle2, XCircle } from 'lucide-react'

export const metadata = { title: 'Wallet — Poortal' }

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatDate(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  return `${d.getDate()} ${MONTH_LABELS[d.getMonth()]} ${d.getFullYear()}`
}

function StatusBadge({ status }: { status: string }) {
  if (status === 'confirmed' || status === 'completed') {
    return (
      <span className="flex items-center gap-1 text-[10px] font-bold text-emerald-600 bg-emerald-50 px-2 py-0.5 rounded-full">
        <CheckCircle2 className="h-3 w-3" />
        {status === 'completed' ? 'Completado' : 'Confirmado'}
      </span>
    )
  }
  if (status === 'cancelled' || status === 'refunded') {
    return (
      <span className="flex items-center gap-1 text-[10px] font-bold text-red-500 bg-red-50 px-2 py-0.5 rounded-full">
        <XCircle className="h-3 w-3" />
        Cancelado
      </span>
    )
  }
  return (
    <span className="flex items-center gap-1 text-[10px] font-bold text-amber-600 bg-amber-50 px-2 py-0.5 rounded-full">
      <Clock className="h-3 w-3" />
      Pendiente
    </span>
  )
}

export default async function WalletPage() {
  const session = await auth.api.getSession({ headers: await headers() })
  const cookieStore = await cookies()

  let bookings: BookingWithTickets[] = []

  if (session?.user) {
    const profile = await prisma.profiles.findFirst({
      where: { user_id: session.user.id },
      select: { id: true },
    })
    if (profile) {
      bookings = await getBookingsByProfile(profile.id)
    }
  } else {
    const raw = cookieStore.get('guest_tokens')?.value
    const tokens: string[] = raw ? JSON.parse(raw) : []
    bookings = await getBookingsByGuestTokens(tokens)
  }

  return (
    <div className="bg-background min-h-screen pb-24">
      {/* Header */}
      <div className="flex items-center justify-between px-6 pt-6 pb-4 bg-background sticky top-0 z-10 border-b border-border/50">
        <div className="flex items-center gap-2">
          <Wallet className="h-5 w-5 text-primary" strokeWidth={2} />
          <h1 className="text-base font-bold text-foreground tracking-wide uppercase">Wallet</h1>
        </div>
        <span className="text-xs text-muted-foreground">{bookings.length} reservas</span>
      </div>

      <main className="container mx-auto max-w-md px-4 mt-4 flex flex-col gap-3">
        {bookings.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
            <div className="w-16 h-16 rounded-full bg-muted flex items-center justify-center">
              <Wallet className="h-7 w-7 text-muted-foreground" strokeWidth={1.5} />
            </div>
            <div>
              <p className="font-semibold text-foreground">Sin reservas todavía</p>
              <p className="text-xs text-muted-foreground mt-1">
                Tus tickets aparecerán aquí después de reservar.
              </p>
            </div>
            <Link
              href={ROUTES.home}
              className="bg-primary text-primary-foreground rounded-full px-8 py-3 text-sm font-semibold active:scale-95 transition-transform"
            >
              Explorar experiencias
            </Link>
          </div>
        ) : (
          bookings.map((booking) => {
            const firstTicket = booking.tickets[0]
            const img = firstTicket?.experience?.cover_image_url
            const fmt = (n: number) =>
              new Intl.NumberFormat('es-MX', {
                style: 'currency',
                currency: booking.currency,
                minimumFractionDigits: 0,
              }).format(n)

            return (
              <Link
                key={booking.id}
                href={ROUTES.walletTicket(booking.id)}
                className="flex bg-card border border-border rounded-2xl shadow-sm overflow-hidden active:scale-[0.98] transition-transform"
              >
                {/* Image thumbnail */}
                <div className="w-24 h-24 shrink-0 relative bg-muted">
                  {img ? (
                    <Image
                      src={img}
                      alt={firstTicket?.experience?.title || ''}
                      fill
                      className="object-cover"
                      sizes="96px"
                    />
                  ) : (
                    <div className="w-full h-full bg-muted" />
                  )}
                </div>

                {/* Content */}
                <div className="flex-1 px-4 py-3 flex flex-col justify-between min-w-0">
                  <div className="flex items-start justify-between gap-2">
                    <p className="text-sm font-bold text-foreground line-clamp-1 flex-1">
                      {firstTicket?.experience?.title || 'Experiencia'}
                    </p>
                    <StatusBadge status={booking.status} />
                  </div>

                  {firstTicket?.service_date && (
                    <p className="text-xs text-muted-foreground mt-0.5">
                      {formatDate(firstTicket.service_date)}
                      {firstTicket.service_time && ` · ${firstTicket.service_time}`}
                    </p>
                  )}

                  <div className="flex items-center justify-between mt-2">
                    <div>
                      <span className="text-[10px] text-muted-foreground">{booking.booking_number}</span>
                      <p className="text-xs font-bold text-primary">{fmt(booking.total_amount)}</p>
                    </div>
                    <div className="flex items-center gap-1 text-muted-foreground">
                      <span className="text-[10px]">
                        {booking.tickets.length} ticket{booking.tickets.length !== 1 ? 's' : ''}
                      </span>
                      <ChevronRight className="h-3.5 w-3.5" />
                    </div>
                  </div>
                </div>
              </Link>
            )
          })
        )}
      </main>
    </div>
  )
}
