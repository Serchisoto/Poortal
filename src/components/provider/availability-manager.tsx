'use client'

import { useActionState, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { setSlotInventoryAction } from '@/actions/ticket-types'
import {
  addAvailabilityAction,
  addRecurringAvailabilityAction,
  type ExperienceActionState,
} from '@/actions/experiences'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Badge } from '@/components/ui/badge'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Calendar, ChevronDown, Clock, Plus, Repeat, Ticket } from 'lucide-react'

interface AvailabilitySlot {
  id: string
  date: string
  start_time: string
  end_time: string | null
  total_spots: number
  booked_spots: number
  is_blocked: boolean
  inventory: { subcategoryId: string; stock: number | null; booked: number; priceOverride: number | null }[]
}

export interface InventorySubcategory {
  id: string
  label: string
  basePrice: number
}

interface AvailabilityManagerProps {
  experienceId: string
  availability: AvailabilitySlot[]
  subcategories: InventorySubcategory[]
}

/** Stock y precio opcional por boleto (inputs inv_stock_<id> / inv_price_<id>). */
function InventoryFields({ subcategories }: { subcategories: InventorySubcategory[] }) {
  if (subcategories.length === 0) return null
  return (
    <div className="space-y-2">
      <Label>Por boleto (opcional)</Label>
      <p className="text-xs text-muted-foreground">
        Vacío = sin límite propio (solo el cupo total) y precio base.
      </p>
      <div className="space-y-2">
        {subcategories.map((s) => (
          <div key={s.id} className="grid grid-cols-[1fr_6rem_7rem] items-center gap-2 text-sm">
            <span className="truncate">{s.label}</span>
            <Input name={`inv_stock_${s.id}`} type="number" min={0} placeholder="Stock" aria-label={`Stock ${s.label}`} />
            <Input
              name={`inv_price_${s.id}`}
              type="number"
              min={0}
              step="0.01"
              placeholder={`$${s.basePrice}`}
              aria-label={`Precio ${s.label}`}
            />
          </div>
        ))}
      </div>
    </div>
  )
}

function SlotInventoryEditor({
  slot,
  subcategories,
}: {
  slot: AvailabilitySlot
  subcategories: InventorySubcategory[]
}) {
  const router = useRouter()
  const [pending, startTransition] = useTransition()
  const byId = new Map(slot.inventory.map((i) => [i.subcategoryId, i]))
  const [values, setValues] = useState(() =>
    Object.fromEntries(
      subcategories.map((s) => {
        const i = byId.get(s.id)
        return [s.id, { stock: i?.stock?.toString() ?? '', price: i?.priceOverride?.toString() ?? '' }]
      })
    )
  )

  function save() {
    const entries = subcategories.map((s) => ({
      subcategoryId: s.id,
      stock: values[s.id].stock === '' ? null : Number(values[s.id].stock),
      priceOverride: values[s.id].price === '' ? null : Number(values[s.id].price),
    }))
    startTransition(async () => {
      const r = await setSlotInventoryAction(slot.id, entries)
      if (r.error) toast.error(r.error)
      else {
        toast.success(r.success ?? 'Guardado')
        router.refresh()
      }
    })
  }

  return (
    <div className="space-y-2 border-t bg-muted/30 p-3">
      {subcategories.map((s) => (
        <div key={s.id} className="grid grid-cols-[1fr_5rem_6rem_7rem] items-center gap-2 text-sm">
          <span className="truncate">{s.label}</span>
          <span className="text-xs text-muted-foreground">{byId.get(s.id)?.booked ?? 0} vendidos</span>
          <Input
            type="number"
            min={0}
            placeholder="Stock"
            aria-label={`Stock ${s.label}`}
            value={values[s.id].stock}
            onChange={(e) => setValues((v) => ({ ...v, [s.id]: { ...v[s.id], stock: e.target.value } }))}
          />
          <Input
            type="number"
            min={0}
            step="0.01"
            placeholder={`$${s.basePrice}`}
            aria-label={`Precio ${s.label}`}
            value={values[s.id].price}
            onChange={(e) => setValues((v) => ({ ...v, [s.id]: { ...v[s.id], price: e.target.value } }))}
          />
        </div>
      ))}
      <Button size="sm" onClick={save} disabled={pending}>
        {pending ? 'Guardando...' : 'Guardar boletos de este horario'}
      </Button>
    </div>
  )
}

const WEEKDAYS = [
  { label: 'Dom', value: 0 },
  { label: 'Lun', value: 1 },
  { label: 'Mar', value: 2 },
  { label: 'Mié', value: 3 },
  { label: 'Jue', value: 4 },
  { label: 'Vie', value: 5 },
  { label: 'Sáb', value: 6 },
]

function WeekdayPicker({
  selected,
  onChange,
}: {
  selected: number[]
  onChange: (days: number[]) => void
}) {
  function toggle(day: number) {
    onChange(
      selected.includes(day) ? selected.filter((d) => d !== day) : [...selected, day]
    )
  }

  const presets = [
    { label: 'Lun–Vie', days: [1, 2, 3, 4, 5] },
    { label: 'Lun–Sáb', days: [1, 2, 3, 4, 5, 6] },
    { label: 'Fin de semana', days: [0, 6] },
    { label: 'Todos', days: [0, 1, 2, 3, 4, 5, 6] },
  ]

  return (
    <div className="space-y-2">
      <Label>Días de la semana *</Label>
      <div className="flex flex-wrap gap-1">
        {WEEKDAYS.map((d) => (
          <button
            key={d.value}
            type="button"
            onClick={() => toggle(d.value)}
            className={`rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              selected.includes(d.value)
                ? 'bg-primary text-primary-foreground'
                : 'border border-input bg-background hover:bg-accent'
            }`}
          >
            {d.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap gap-1">
        {presets.map((p) => (
          <button
            key={p.label}
            type="button"
            onClick={() => onChange(p.days)}
            className="rounded-md border border-dashed px-2 py-1 text-xs text-muted-foreground hover:border-primary hover:text-primary transition-colors"
          >
            {p.label}
          </button>
        ))}
      </div>
      {/* Hidden inputs for form submission */}
      {selected.map((d) => (
        <input key={d} type="hidden" name="weekdays" value={d} />
      ))}
    </div>
  )
}

export function AvailabilityManager({ experienceId, availability, subcategories }: AvailabilityManagerProps) {
  const [openSlot, setOpenSlot] = useState<string | null>(null)
  const [mode, setMode] = useState<'single' | 'recurring'>('single')
  const [selectedDays, setSelectedDays] = useState<number[]>([1, 2, 3, 4, 5])

  const [singleState, singleFormAction, singlePending] = useActionState<ExperienceActionState, FormData>(
    addAvailabilityAction,
    {}
  )
  const [recurringState, recurringFormAction, recurringPending] = useActionState<ExperienceActionState, FormData>(
    addRecurringAvailabilityAction,
    {}
  )

  const formatDate = (dateStr: string) => {
    const MONTHS = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic']
    const DAYS = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb']
    const [year, month, day] = dateStr.split('-').map(Number)
    const date = new Date(year, month - 1, day)
    return `${DAYS[date.getDay()]}, ${day} ${MONTHS[month - 1]}`
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Calendar className="h-5 w-5" />
          Disponibilidad
        </CardTitle>
        <CardDescription>
          Agrega fechas y horarios en los que esta experiencia estara disponible.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Existing slots */}
        {availability.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-medium">Fechas programadas</h4>
            {availability.map((slot) => (
              <div key={slot.id} className="rounded-md border text-sm">
                <div className="flex items-center justify-between p-3">
                  <div className="flex items-center gap-3">
                    <Calendar className="h-4 w-4 text-muted-foreground" />
                    <span className="font-medium">{formatDate(slot.date)}</span>
                    <span className="flex items-center gap-1 text-muted-foreground">
                      <Clock className="h-3.5 w-3.5" />
                      {slot.start_time.slice(0, 5)}
                      {slot.end_time && ` - ${slot.end_time.slice(0, 5)}`}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <Badge variant={slot.booked_spots > 0 ? 'default' : 'secondary'}>
                      {slot.booked_spots}/{slot.total_spots} reservados
                    </Badge>
                    <Button
                      type="button"
                      size="sm"
                      variant="ghost"
                      onClick={() => setOpenSlot(openSlot === slot.id ? null : slot.id)}
                      aria-expanded={openSlot === slot.id}
                    >
                      <Ticket className="mr-1 h-3.5 w-3.5" />
                      Boletos
                      <ChevronDown className="ml-1 h-3.5 w-3.5" />
                    </Button>
                  </div>
                </div>
                {openSlot === slot.id && <SlotInventoryEditor slot={slot} subcategories={subcategories} />}
              </div>
            ))}
          </div>
        )}

        {/* Mode toggle */}
        <div className="flex gap-2 rounded-lg border p-1 w-fit">
          <button
            type="button"
            onClick={() => setMode('single')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              mode === 'single' ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'
            }`}
          >
            <Plus className="h-3.5 w-3.5" />
            Fecha única
          </button>
          <button
            type="button"
            onClick={() => setMode('recurring')}
            className={`flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium transition-colors ${
              mode === 'recurring' ? 'bg-primary text-primary-foreground' : 'hover:bg-accent'
            }`}
          >
            <Repeat className="h-3.5 w-3.5" />
            Recurrente
          </button>
        </div>

        {/* Single date form */}
        {mode === 'single' && (
          <form action={singleFormAction} className="space-y-4 rounded-md border p-4">
            <h4 className="flex items-center gap-2 text-sm font-medium">
              <Plus className="h-4 w-4" />
              Agregar fecha
            </h4>
            <input type="hidden" name="experience_id" value={experienceId} />

            {singleState.error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {singleState.error}
              </div>
            )}
            {singleState.success && (
              <div className="rounded-md bg-green-500/10 p-3 text-sm text-green-700">
                {singleState.success}
              </div>
            )}

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="avail_date">Fecha *</Label>
                <Input
                  id="avail_date"
                  name="date"
                  type="date"
                  required
                  min={new Date().toISOString().split('T')[0]}
                  suppressHydrationWarning
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="avail_start">Hora inicio *</Label>
                <Input id="avail_start" name="start_time" type="time" required />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="avail_end">Hora fin</Label>
                <Input id="avail_end" name="end_time" type="time" />
              </div>
              <div className="space-y-2">
                <Label htmlFor="avail_spots">Cupo total del horario *</Label>
                <Input
                  id="avail_spots"
                  name="total_spots"
                  type="number"
                  min={1}
                  defaultValue={10}
                  required
                />
              </div>
            </div>

            <InventoryFields subcategories={subcategories} />

            <Button type="submit" size="sm" disabled={singlePending}>
              {singlePending ? 'Agregando...' : 'Agregar Fecha'}
            </Button>
          </form>
        )}

        {/* Recurring form */}
        {mode === 'recurring' && (
          <form action={recurringFormAction} className="space-y-4 rounded-md border p-4">
            <h4 className="flex items-center gap-2 text-sm font-medium">
              <Repeat className="h-4 w-4" />
              Disponibilidad recurrente
            </h4>
            <input type="hidden" name="experience_id" value={experienceId} />

            {recurringState.error && (
              <div className="rounded-md bg-destructive/10 p-3 text-sm text-destructive">
                {recurringState.error}
              </div>
            )}
            {recurringState.success && (
              <div className="rounded-md bg-green-500/10 p-3 text-sm text-green-700">
                {recurringState.success}
              </div>
            )}

            <WeekdayPicker selected={selectedDays} onChange={setSelectedDays} />

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="rec_from">Desde *</Label>
                <Input
                  id="rec_from"
                  name="date_from"
                  type="date"
                  required
                  min={new Date().toISOString().split('T')[0]}
                  suppressHydrationWarning
                />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rec_to">Hasta *</Label>
                <Input
                  id="rec_to"
                  name="date_to"
                  type="date"
                  required
                  min={new Date().toISOString().split('T')[0]}
                  suppressHydrationWarning
                />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="rec_start">Hora inicio *</Label>
                <Input id="rec_start" name="start_time" type="time" required />
              </div>
              <div className="space-y-2">
                <Label htmlFor="rec_end">Hora fin</Label>
                <Input id="rec_end" name="end_time" type="time" />
              </div>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div className="space-y-2">
                <Label htmlFor="rec_spots">Cupo total por horario *</Label>
                <Input
                  id="rec_spots"
                  name="total_spots"
                  type="number"
                  min={1}
                  defaultValue={10}
                  required
                />
              </div>
            </div>

            <InventoryFields subcategories={subcategories} />

            <Button type="submit" size="sm" disabled={recurringPending || selectedDays.length === 0}>
              {recurringPending ? 'Generando fechas...' : 'Agregar fechas recurrentes'}
            </Button>
          </form>
        )}
      </CardContent>
    </Card>
  )
}
