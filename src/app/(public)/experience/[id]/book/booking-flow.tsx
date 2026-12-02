'use client'

import { useState, useMemo } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, Info, Minus, Plus } from 'lucide-react'
import { cn } from '@/lib/utils'
import { useCartStore } from '@/stores/cart-store'
import type { SlotWithOptionsDTO, TicketTypeDTO } from '@/lib/tickets'

interface ExperienceInfo {
  id: string
  title: string
  shortDescription: string | null
  coverImageUrl: string | null
  providerName: string
  providerId: string
  priceAmount: number
  priceCurrency: string
  pricingType: 'per_person' | 'per_group' | 'flat_rate'
  maxCapacity: number
  subcategoryName: string | null
}

type AvailabilitySlot = SlotWithOptionsDTO

const DAY_LABELS = ['SUN', 'MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT']
const MONTH_LABELS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export function BookingFlow({
  experience,
  availability,
  catalog,
}: {
  experience: ExperienceInfo
  availability: AvailabilitySlot[]
  catalog: TicketTypeDTO[]
}) {
  const router = useRouter()
  const addItem = useCartStore((s) => s.addItem)

  // Group slots by date
  const slotsByDate = useMemo(() => {
    const map: Record<string, AvailabilitySlot[]> = {}
    availability.forEach((slot) => {
      if (!map[slot.date]) map[slot.date] = []
      map[slot.date].push(slot)
    })
    return map
  }, [availability])

  const dates = Object.keys(slotsByDate).sort().slice(0, 7)

  const [selectedDate, setSelectedDate] = useState<string>(dates[0] || '')
  const [selectedSlot, setSelectedSlot] = useState<AvailabilitySlot | null>(
    dates[0] ? slotsByDate[dates[0]][0] : null
  )
  const [quantities, setQuantities] = useState<Record<string, number>>({})
  const [activeTypeId, setActiveTypeId] = useState<string>(catalog[0]?.id ?? '')

  const timeSlotsForDate = selectedDate ? slotsByDate[selectedDate] || [] : []
  const activeType = catalog.find((t) => t.id === activeTypeId) ?? catalog[0]

  const optionBySub = useMemo(
    () => new Map((selectedSlot?.options ?? []).map((o) => [o.subcategoryId, o])),
    [selectedSlot]
  )
  const subById = useMemo(
    () => new Map(catalog.flatMap((t) => t.subcategories.map((s) => [s.id, { sub: s, type: t }] as const))),
    [catalog]
  )

  const totalQty = Object.values(quantities).reduce((a, b) => a + b, 0)
  const slotRemaining = selectedSlot?.remaining ?? 0

  const priceOf = (subId: string) => optionBySub.get(subId)?.price ?? subById.get(subId)?.sub.base_price ?? 0

  const total = Object.entries(quantities).reduce((acc, [subId, q]) => acc + priceOf(subId) * q, 0)

  function maxFor(subId: string) {
    const sub = subById.get(subId)?.sub
    const current = quantities[subId] ?? 0
    const own = optionBySub.get(subId)?.remaining
    const sharedLeft = slotRemaining - (totalQty - current)
    return Math.max(0, Math.min(own ?? Infinity, sharedLeft, sub?.max_per_order ?? Infinity))
  }

  function changeQty(subId: string, delta: number) {
    const sub = subById.get(subId)?.sub
    const current = quantities[subId] ?? 0
    let next = current + delta
    const min = sub?.min_per_order ?? 0
    if (delta > 0 && current === 0 && min > 1) next = min
    if (delta < 0 && next < min) next = 0
    next = Math.max(0, Math.min(maxFor(subId), next))
    setQuantities((q) => ({ ...q, [subId]: next }))
  }

  const formattedTotal = new Intl.NumberFormat('es-MX', {
    style: 'currency',
    currency: experience.priceCurrency || 'MXN',
    minimumFractionDigits: 2,
  }).format(total)

  function handleSelectDate(date: string) {
    setSelectedDate(date)
    const slots = slotsByDate[date] || []
    setSelectedSlot(slots[0] || null)
    setQuantities({})
  }

  function handleSelectSlot(slot: AvailabilitySlot) {
    setSelectedSlot(slot)
    setQuantities({})
  }

  function handleContinue() {
    if (!selectedSlot || totalQty === 0) return
    const lines = Object.entries(quantities)
      .filter(([, q]) => q > 0)
      .map(([subId, q]) => {
        const info = subById.get(subId)!
        const label =
          catalog.length > 1 || info.type.name_es !== 'General'
            ? `${info.type.name_es} · ${info.sub.name_es}`
            : info.sub.name_es
        return { subcategoryId: subId, label, quantity: q, unitPrice: priceOf(subId) }
      })
    addItem({
      experienceId: experience.id,
      availabilityId: selectedSlot.id,
      title: experience.title,
      shortDescription: experience.shortDescription,
      coverImageUrl: experience.coverImageUrl,
      providerName: experience.providerName,
      providerId: experience.providerId,
      quantity: totalQty,
      unitPrice: totalQty > 0 ? total / totalQty : 0,
      currency: experience.priceCurrency,
      serviceDate: selectedSlot.date,
      serviceTime: selectedSlot.start_time,
      pricingType: experience.pricingType,
      lines,
    })
    router.push('/cart')
  }

  function formatTime(time: string) {
    const hhmm = time.includes('T') ? time.slice(11, 16) : time
    const [h, m] = hhmm.split(':').map(Number)
    const ampm = h >= 12 ? 'pm' : 'am'
    const h12 = h % 12 || 12
    return `${h12}:${m.toString().padStart(2, '0')} ${ampm}`
  }

  function formatDate(dateStr: string) {
    const d = new Date(dateStr + 'T00:00:00')
    return {
      day: DAY_LABELS[d.getDay()],
      num: d.getDate(),
      month: MONTH_LABELS[d.getMonth()],
    }
  }

  return (
    <div className="h-full bg-background flex flex-col overflow-hidden">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 pt-6 pb-4 flex-shrink-0">
        <button
          onClick={() => router.back()}
          className="p-2 -ml-2 text-foreground active:scale-95 transition-transform"
        >
          <ChevronLeft className="h-8 w-8" strokeWidth={3} />
        </button>
        <div className="flex-1 flex items-center justify-center">
          <div className="border border-border rounded-full px-10 py-2.5 shadow-sm">
            <h1 className="text-base font-bold text-foreground tracking-wide uppercase text-center">
              {experience.title}
            </h1>
          </div>
        </div>
        <div className="w-10" />
      </div>

      <main className="flex-1 overflow-y-auto container mx-auto max-w-md px-6 flex flex-col gap-6 mt-2">
        {/* Date selection */}
        {dates.length > 0 ? (
          <div className="flex gap-3 overflow-x-auto pb-1 scrollbar-none">
            {dates.map((date) => {
              const { day, num, month } = formatDate(date)
              const isSelected = date === selectedDate
              return (
                <button
                  key={date}
                  onClick={() => handleSelectDate(date)}
                  className={cn(
                    'flex flex-col items-center justify-center rounded-full px-5 py-2.5 shrink-0 transition-colors',
                    isSelected
                      ? 'bg-primary text-primary-foreground'
                      : 'border border-border text-muted-foreground'
                  )}
                >
                  <span className="text-[10px] font-bold tracking-wider uppercase">{day}</span>
                  <span className="text-[10px]">{num} {month}</span>
                </button>
              )
            })}
          </div>
        ) : (
          <p className="text-sm text-muted-foreground text-center py-4">
            No hay fechas disponibles
          </p>
        )}

        {/* Time slots */}
        {timeSlotsForDate.length > 0 && (
          <div className="flex gap-2 flex-wrap">
            {timeSlotsForDate.map((slot) => (
              <button
                key={slot.id}
                onClick={() => handleSelectSlot(slot)}
                className={cn(
                  'rounded-md px-4 py-2 text-sm font-semibold transition-colors',
                  selectedSlot?.id === slot.id
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border text-muted-foreground'
                )}
              >
                {formatTime(slot.start_time)}
              </button>
            ))}
          </div>
        )}

        {/* Tipos de boleto */}
        {catalog.length > 1 && (
          <div className="flex gap-2">
            {catalog.map((t) => (
              <button
                key={t.id}
                onClick={() => setActiveTypeId(t.id)}
                className={cn(
                  'flex-1 py-3 text-xs font-semibold rounded-md shadow-sm transition-colors',
                  activeType?.id === t.id
                    ? 'bg-primary text-primary-foreground'
                    : 'border border-border text-muted-foreground'
                )}
              >
                {t.name_es.toUpperCase()}
              </button>
            ))}
          </div>
        )}
        {activeType?.description_es && (
          <p className="text-xs text-muted-foreground -mt-3">{activeType.description_es}</p>
        )}

        {/* Subcategorías */}
        {selectedSlot && activeType && (
          <div className="flex flex-col gap-3">
            {activeType.subcategories.map((sub) => {
              const q = quantities[sub.id] ?? 0
              const opt = optionBySub.get(sub.id)
              const soldOut = (opt?.remaining ?? slotRemaining) === 0 || slotRemaining === 0
              const ageHint =
                sub.min_age != null || sub.max_age != null
                  ? `${sub.min_age ?? 0}${sub.max_age != null ? `–${sub.max_age}` : '+'} años`
                  : null
              const formatted = new Intl.NumberFormat('es-MX', {
                style: 'currency',
                currency: experience.priceCurrency,
                minimumFractionDigits: 2,
              }).format(priceOf(sub.id))

              return (
                <div
                  key={sub.id}
                  className={cn(
                    'flex items-center justify-between px-4 py-3 rounded-full border border-border shadow-sm bg-background',
                    soldOut && 'opacity-50'
                  )}
                >
                  <div className="flex items-center gap-3">
                    <div className="bg-primary rounded-full h-6 w-6 flex items-center justify-center shrink-0">
                      <Info className="text-primary-foreground h-3.5 w-3.5" strokeWidth={3} />
                    </div>
                    <div className="flex flex-col">
                      <span className="text-[10px] text-primary font-bold leading-tight">{sub.name_es}</span>
                      <span className="text-[10px] text-muted-foreground font-medium leading-tight mb-0.5">
                        {soldOut
                          ? 'Agotado'
                          : [ageHint, opt?.remaining != null ? `${opt.remaining} disponibles` : null]
                              .filter(Boolean)
                              .join(' · ') || activeType.name_es}
                      </span>
                      <span className="font-bold text-foreground text-sm">{formatted}</span>
                    </div>
                  </div>

                  <div className="flex items-center gap-4 pr-1">
                    <button
                      onClick={() => changeQty(sub.id, -1)}
                      disabled={q === 0}
                      aria-label={`Quitar ${sub.name_es}`}
                      className="p-1 active:scale-95 text-foreground disabled:opacity-30"
                    >
                      <Minus className="h-5 w-5" strokeWidth={3} />
                    </button>
                    <span className="font-bold text-sm w-4 text-center">{q}</span>
                    <button
                      onClick={() => changeQty(sub.id, 1)}
                      disabled={soldOut || q >= maxFor(sub.id)}
                      aria-label={`Agregar ${sub.name_es}`}
                      className="bg-primary text-primary-foreground rounded-full p-1.5 shadow-sm active:scale-95 disabled:opacity-30"
                    >
                      <Plus className="h-5 w-5" strokeWidth={3} />
                    </button>
                  </div>
                </div>
              )
            })}
            <p className="text-[11px] text-muted-foreground text-center">
              {slotRemaining} {slotRemaining === 1 ? 'lugar disponible' : 'lugares disponibles'} en este horario
            </p>
          </div>
        )}
      </main>

      {/* Bottom bar */}
      <div className="flex-shrink-0 px-6 pb-6 pt-2 bg-background border-t border-border/50">
        <div className="bg-background rounded-[2rem] border border-border shadow-lg px-6 py-4 flex items-center justify-between">
          <div className="flex items-baseline gap-4">
            <span className="text-primary font-bold tracking-widest text-lg">TOTAL</span>
            <span className="text-foreground font-bold text-lg">{formattedTotal}</span>
          </div>
          <button
            onClick={handleContinue}
            disabled={!selectedSlot || totalQty === 0}
            className={cn(
              'flex items-center gap-1 text-primary-foreground rounded-xl px-5 py-2.5 text-sm font-semibold active:scale-95 transition-all',
              selectedSlot && totalQty > 0 ? 'bg-primary' : 'bg-muted text-muted-foreground'
            )}
          >
            continue
            <ChevronRight className="h-4 w-4" strokeWidth={3} />
          </button>
        </div>
      </div>
    </div>
  )
}
