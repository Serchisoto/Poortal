'use client'

import { useEffect, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import Image from 'next/image'
import QRCode from 'qrcode'
import { ChevronLeft, CheckCircle2, MapPin, Clock, Users, Calendar, Share2 } from 'lucide-react'
import { cn } from '@/lib/utils'
import type { BookingWithTickets, TicketWithDetails } from '@/queries/wallet'

const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

function formatDate(dateStr: string) {
  const d = new Date(dateStr + 'T00:00:00')
  return `${d.getDate()} ${MONTH_LABELS[d.getMonth()]} ${d.getFullYear()}`
}

function formatTime(t: string | null) {
  if (!t) return null
  const [h, m] = t.split(':').map(Number)
  const ampm = h >= 12 ? 'pm' : 'am'
  return `${h % 12 || 12}:${m.toString().padStart(2, '0')} ${ampm}`
}

function QRCanvas({ value }: { value: string }) {
  const canvasRef = useRef<HTMLCanvasElement>(null)

  useEffect(() => {
    if (canvasRef.current) {
      QRCode.toCanvas(canvasRef.current, value, {
        width: 220,
        margin: 2,
        color: { dark: '#0f172a', light: '#ffffff' },
      })
    }
  }, [value])

  return (
    <canvas
      ref={canvasRef}
      className="rounded-xl"
      style={{ maxWidth: '100%', height: 'auto' }}
    />
  )
}

function TicketCard({ ticket }: { ticket: TicketWithDetails }) {
  const isUsed = ticket.status === 'used'
  const isCancelled = ticket.status === 'cancelled'
  const isExpired = ticket.status === 'expired'
  const isInactive = isUsed || isCancelled || isExpired

  return (
    <div className={cn(
      'relative bg-card border border-border rounded-2xl overflow-hidden shadow-sm flex flex-col',
      isInactive && 'opacity-60'
    )}>
      {/* Cover image strip */}
      {ticket.experience.cover_image_url && (
        <div className="relative h-32 w-full bg-muted">
          <Image
            src={ticket.experience.cover_image_url}
            alt={ticket.experience.title}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 448px"
          />
          <div className="absolute inset-0 bg-gradient-to-b from-transparent to-black/60" />
          <div className="absolute bottom-3 left-4 right-4">
            <h2 className="text-white font-bold text-sm line-clamp-1">{ticket.experience.title}</h2>
            {ticket.provider && (
              <p className="text-white/70 text-[10px] mt-0.5">{ticket.provider.business_name}</p>
            )}
          </div>
        </div>
      )}

      {/* Serrated notches */}
      <div className="relative flex items-center">
        <div className="absolute left-0 w-4 h-4 rounded-full bg-background border border-border -translate-x-1/2" />
        <div className="flex-1 mx-5 border-t border-dashed border-border" />
        <div className="absolute right-0 w-4 h-4 rounded-full bg-background border border-border translate-x-1/2" />
      </div>

      {/* Ticket body */}
      <div className="px-5 py-4 flex flex-col gap-4">
        {/* Info grid */}
        <div className="grid grid-cols-2 gap-3">
          <div className="flex flex-col gap-0.5">
            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">Fecha</span>
            <div className="flex items-center gap-1">
              <Calendar className="h-3 w-3 text-primary shrink-0" />
              <span className="text-xs font-semibold text-foreground">
                {formatDate(ticket.service_date)}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">Hora</span>
            <div className="flex items-center gap-1">
              <Clock className="h-3 w-3 text-primary shrink-0" />
              <span className="text-xs font-semibold text-foreground">
                {formatTime(ticket.service_time) ?? 'Por confirmar'}
              </span>
            </div>
          </div>

          <div className="flex flex-col gap-0.5">
            <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">Boletos</span>
            <div className="flex items-center gap-1">
              <Users className="h-3 w-3 text-primary shrink-0" />
              <span className="text-xs font-semibold text-foreground">
                {ticket.breakdown ?? `× ${ticket.quantity}`}
              </span>
            </div>
          </div>

          {ticket.experience.meeting_point && (
            <div className="flex flex-col gap-0.5">
              <span className="text-[9px] font-bold text-muted-foreground uppercase tracking-widest">Punto de encuentro</span>
              <div className="flex items-start gap-1">
                <MapPin className="h-3 w-3 text-primary shrink-0 mt-0.5" />
                <span className="text-xs font-semibold text-foreground line-clamp-2">
                  {ticket.experience.meeting_point}
                </span>
              </div>
            </div>
          )}
        </div>

        {/* Dashed divider with notches */}
        <div className="relative flex items-center">
          <div className="absolute left-0 w-4 h-4 rounded-full bg-background border border-border -translate-x-[calc(100%+20px)]" />
          <div className="flex-1 border-t border-dashed border-border" />
          <div className="absolute right-0 w-4 h-4 rounded-full bg-background border border-border translate-x-[calc(100%+20px)]" />
        </div>

        {/* QR Code */}
        <div className="flex flex-col items-center gap-3 py-2">
          {isUsed ? (
            <div className="flex flex-col items-center gap-2">
              <div className="w-16 h-16 rounded-full bg-emerald-100 flex items-center justify-center">
                <CheckCircle2 className="h-8 w-8 text-emerald-600" strokeWidth={2} />
              </div>
              <span className="text-xs font-bold text-emerald-600">Ticket escaneado</span>
            </div>
          ) : isCancelled ? (
            <span className="text-sm font-bold text-red-500">Cancelado</span>
          ) : (
            <>
              <QRCanvas value={ticket.qr_code} />
              <p className="text-[9px] text-muted-foreground font-mono tracking-widest">
                {ticket.qr_code.toUpperCase().slice(0, 8)}
              </p>
              <p className="text-[9px] text-muted-foreground text-center">
                Muestra este código al proveedor
              </p>
            </>
          )}
        </div>
      </div>
    </div>
  )
}

interface Props {
  booking: BookingWithTickets
  isJustConfirmed: boolean
}

export function TicketBoardingPass({ booking, isJustConfirmed }: Props) {
  const router = useRouter()
  const [showBanner, setShowBanner] = useState(isJustConfirmed)

  useEffect(() => {
    if (isJustConfirmed) {
      const t = setTimeout(() => setShowBanner(false), 5000)
      return () => clearTimeout(t)
    }
  }, [isJustConfirmed])

  const fmt = (n: number) =>
    new Intl.NumberFormat('es-MX', {
      style: 'currency',
      currency: booking.currency,
      minimumFractionDigits: 0,
    }).format(n)

  function handleShare() {
    if (navigator.share) {
      navigator.share({
        title: 'Mi ticket — Poortal',
        text: `Reserva ${booking.booking_number}`,
        url: window.location.href,
      })
    }
  }

  return (
    <div className="bg-background min-h-screen pb-24">
      {/* Confirmation banner */}
      {showBanner && (
        <div className="bg-emerald-500 text-white text-center py-3 px-4 animate-in slide-in-from-top duration-500">
          <div className="flex items-center justify-center gap-2">
            <CheckCircle2 className="h-4 w-4" strokeWidth={2.5} />
            <span className="text-sm font-bold">Reserva confirmada</span>
          </div>
          <p className="text-xs text-emerald-100 mt-0.5">Tu ticket está listo para usar</p>
        </div>
      )}

      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-5 pb-4">
        <button
          onClick={() => router.push('/wallet')}
          className="p-2 -ml-2 text-foreground active:scale-95 transition-transform"
        >
          <ChevronLeft className="h-7 w-7" strokeWidth={2.5} />
        </button>
        <div className="flex-1 flex items-center justify-center">
          <div className="border border-border rounded-full px-8 py-2 shadow-sm">
            <span className="text-sm font-bold text-foreground tracking-wide uppercase">
              {booking.booking_number}
            </span>
          </div>
        </div>
        <button
          onClick={handleShare}
          className="p-2 -mr-2 text-muted-foreground active:scale-95 transition-transform"
          aria-label="Compartir"
        >
          <Share2 className="h-5 w-5" />
        </button>
      </div>

      {/* Booking summary */}
      <div className="flex items-center justify-between px-6 pb-3">
        <span className="text-xs text-muted-foreground">
          {booking.tickets.length} ticket{booking.tickets.length !== 1 ? 's' : ''}
        </span>
        <span className="text-sm font-bold text-primary">{fmt(booking.total_amount)}</span>
      </div>

      {/* Ticket cards */}
      <div className="px-4 flex flex-col gap-4 container mx-auto max-w-md">
        {booking.tickets.map((ticket) => (
          <TicketCard key={ticket.id} ticket={ticket} />
        ))}
      </div>
    </div>
  )
}
