'use client'

import { useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { toast } from 'sonner'
import { Pencil, Plus, Ticket, Trash2 } from 'lucide-react'
import {
  deleteTicketSubcategoryAction,
  deleteTicketTypeAction,
  upsertTicketSubcategoryAction,
  upsertTicketTypeAction,
  type TicketActionResult,
} from '@/actions/ticket-types'
import type { TicketSubcategoryDTO, TicketTypeDTO } from '@/lib/tickets'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Badge } from '@/components/ui/badge'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'

type Editing =
  | { kind: 'type'; typeId: string | null }
  | { kind: 'sub'; typeId: string; subId: string | null }
  | null

function str(fd: FormData, k: string) {
  return ((fd.get(k) as string | null) ?? '').trim()
}

export function TicketTypesManager({
  experienceId,
  catalog,
  currency,
}: {
  experienceId: string
  catalog: TicketTypeDTO[]
  currency: string
}) {
  const router = useRouter()
  const [editing, setEditing] = useState<Editing>(null)
  const [pending, startTransition] = useTransition()

  const fmt = (n: number) =>
    new Intl.NumberFormat('es-MX', { style: 'currency', currency, minimumFractionDigits: 0 }).format(n)

  function run(action: () => Promise<TicketActionResult>, close = true) {
    startTransition(async () => {
      const r = await action()
      if (r.error) {
        toast.error(r.error)
        return
      }
      if (r.success) toast.success(r.success)
      if (close) setEditing(null)
      router.refresh()
    })
  }

  function submitType(typeId: string | null, fd: FormData) {
    run(() =>
      upsertTicketTypeAction(experienceId, typeId, {
        name_es: str(fd, 'name_es'),
        name_en: str(fd, 'name_en'),
        description_es: str(fd, 'description_es'),
        description_en: str(fd, 'description_en'),
        sort_order: Number(str(fd, 'sort_order') || 0),
      })
    )
  }

  function submitSub(typeId: string, subId: string | null, fd: FormData) {
    run(() =>
      upsertTicketSubcategoryAction(typeId, subId, {
        name_es: str(fd, 'name_es'),
        name_en: str(fd, 'name_en'),
        base_price: str(fd, 'base_price'),
        min_age: str(fd, 'min_age'),
        max_age: str(fd, 'max_age'),
        min_per_order: str(fd, 'min_per_order') || 0,
        max_per_order: str(fd, 'max_per_order'),
        sort_order: Number(str(fd, 'sort_order') || 0),
      })
    )
  }

  const typeForm = (t: TicketTypeDTO | null) => (
    <form
      action={(fd) => submitType(t?.id ?? null, fd)}
      className="space-y-3 rounded-md border bg-muted/30 p-4"
    >
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="tt_name_es">Nombre (ES) *</Label>
          <Input id="tt_name_es" name="name_es" defaultValue={t?.name_es} placeholder="VIP" required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="tt_name_en">Nombre (EN)</Label>
          <Input id="tt_name_en" name="name_en" defaultValue={t?.name_en ?? ''} placeholder="VIP" />
        </div>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        <div className="space-y-1">
          <Label htmlFor="tt_desc_es">Qué incluye (ES)</Label>
          <Textarea id="tt_desc_es" name="description_es" defaultValue={t?.description_es ?? ''} rows={2} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="tt_desc_en">Qué incluye (EN)</Label>
          <Textarea id="tt_desc_en" name="description_en" defaultValue={t?.description_en ?? ''} rows={2} />
        </div>
      </div>
      <div className="flex items-end gap-3">
        <div className="w-28 space-y-1">
          <Label htmlFor="tt_order">Orden</Label>
          <Input id="tt_order" name="sort_order" type="number" min={0} defaultValue={t?.sort_order ?? catalog.length} />
        </div>
        <Button type="submit" size="sm" disabled={pending}>
          {t ? 'Guardar' : 'Crear tipo'}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
          Cancelar
        </Button>
      </div>
    </form>
  )

  const subForm = (typeId: string, s: TicketSubcategoryDTO | null, nextOrder: number) => (
    <form
      action={(fd) => submitSub(typeId, s?.id ?? null, fd)}
      className="space-y-3 rounded-md border bg-muted/30 p-4"
    >
      <div className="grid gap-3 sm:grid-cols-3">
        <div className="space-y-1">
          <Label htmlFor="ts_name_es">Nombre (ES) *</Label>
          <Input id="ts_name_es" name="name_es" defaultValue={s?.name_es} placeholder="Adulto" required />
        </div>
        <div className="space-y-1">
          <Label htmlFor="ts_name_en">Nombre (EN)</Label>
          <Input id="ts_name_en" name="name_en" defaultValue={s?.name_en ?? ''} placeholder="Adult" />
        </div>
        <div className="space-y-1">
          <Label htmlFor="ts_price">Precio base *</Label>
          <Input id="ts_price" name="base_price" type="number" step="0.01" min={0} defaultValue={s?.base_price} required />
        </div>
      </div>
      <div className="grid gap-3 grid-cols-2 sm:grid-cols-5">
        <div className="space-y-1">
          <Label htmlFor="ts_min_age">Edad mín.</Label>
          <Input id="ts_min_age" name="min_age" type="number" min={0} defaultValue={s?.min_age ?? ''} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="ts_max_age">Edad máx.</Label>
          <Input id="ts_max_age" name="max_age" type="number" min={0} defaultValue={s?.max_age ?? ''} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="ts_min_order">Mín. por orden</Label>
          <Input id="ts_min_order" name="min_per_order" type="number" min={0} defaultValue={s?.min_per_order ?? 0} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="ts_max_order">Máx. por orden</Label>
          <Input id="ts_max_order" name="max_per_order" type="number" min={1} defaultValue={s?.max_per_order ?? ''} />
        </div>
        <div className="space-y-1">
          <Label htmlFor="ts_order">Orden</Label>
          <Input id="ts_order" name="sort_order" type="number" min={0} defaultValue={s?.sort_order ?? nextOrder} />
        </div>
      </div>
      <div className="flex gap-3">
        <Button type="submit" size="sm" disabled={pending}>
          {s ? 'Guardar' : 'Crear boleto'}
        </Button>
        <Button type="button" size="sm" variant="ghost" onClick={() => setEditing(null)}>
          Cancelar
        </Button>
      </div>
    </form>
  )

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Ticket className="h-5 w-5" />
          Boletos
        </CardTitle>
        <CardDescription>
          Tipos de boleto (p. ej. Estándar, VIP) y sus subcategorías (Adulto, Niño, INAPAM) con precio propio. El
          stock y precio por horario se ajustan en Disponibilidad.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-4">
        {catalog.map((t) => (
          <div key={t.id} className="rounded-lg border">
            <div className="flex items-start justify-between gap-3 border-b p-3">
              <div>
                <p className="font-medium">
                  {t.name_es}
                  {t.name_en && <span className="ml-2 text-xs text-muted-foreground">/ {t.name_en}</span>}
                </p>
                {t.description_es && <p className="text-xs text-muted-foreground">{t.description_es}</p>}
              </div>
              <div className="flex shrink-0 gap-1">
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Editar tipo"
                  onClick={() => setEditing({ kind: 'type', typeId: t.id })}
                >
                  <Pencil className="h-4 w-4" />
                </Button>
                <Button
                  size="icon"
                  variant="ghost"
                  aria-label="Eliminar tipo"
                  disabled={pending || catalog.length <= 1}
                  onClick={() => {
                    if (confirm(`¿Eliminar el tipo "${t.name_es}" y sus boletos?`)) {
                      run(() => deleteTicketTypeAction(t.id), false)
                    }
                  }}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </div>

            {editing?.kind === 'type' && editing.typeId === t.id && <div className="p-3">{typeForm(t)}</div>}

            <div className="divide-y">
              {t.subcategories.map((s) =>
                editing?.kind === 'sub' && editing.subId === s.id ? (
                  <div key={s.id} className="p-3">
                    {subForm(t.id, s, s.sort_order)}
                  </div>
                ) : (
                  <div key={s.id} className="flex items-center justify-between gap-3 p-3 text-sm">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-medium">{s.name_es}</span>
                      {s.name_en && <span className="text-xs text-muted-foreground">/ {s.name_en}</span>}
                      {(s.min_age != null || s.max_age != null) && (
                        <Badge variant="outline">
                          {s.min_age ?? 0}
                          {s.max_age != null ? `–${s.max_age}` : '+'} años
                        </Badge>
                      )}
                      {(s.min_per_order > 0 || s.max_per_order != null) && (
                        <Badge variant="outline">
                          {s.min_per_order > 0 ? `mín ${s.min_per_order}` : ''}
                          {s.min_per_order > 0 && s.max_per_order != null ? ' · ' : ''}
                          {s.max_per_order != null ? `máx ${s.max_per_order}` : ''}
                        </Badge>
                      )}
                    </div>
                    <div className="flex shrink-0 items-center gap-1">
                      <span className="mr-2 font-semibold">{fmt(s.base_price)}</span>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Editar boleto"
                        onClick={() => setEditing({ kind: 'sub', typeId: t.id, subId: s.id })}
                      >
                        <Pencil className="h-4 w-4" />
                      </Button>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Eliminar boleto"
                        disabled={pending}
                        onClick={() => {
                          if (confirm(`¿Eliminar el boleto "${s.name_es}"?`)) {
                            run(() => deleteTicketSubcategoryAction(s.id), false)
                          }
                        }}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </div>
                )
              )}
            </div>

            <div className="border-t p-3">
              {editing?.kind === 'sub' && editing.typeId === t.id && editing.subId === null ? (
                subForm(t.id, null, t.subcategories.length)
              ) : (
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => setEditing({ kind: 'sub', typeId: t.id, subId: null })}
                >
                  <Plus className="mr-1 h-4 w-4" />
                  Agregar boleto a {t.name_es}
                </Button>
              )}
            </div>
          </div>
        ))}

        {editing?.kind === 'type' && editing.typeId === null ? (
          typeForm(null)
        ) : (
          <Button variant="outline" onClick={() => setEditing({ kind: 'type', typeId: null })}>
            <Plus className="mr-1 h-4 w-4" />
            Agregar tipo de boleto
          </Button>
        )}
      </CardContent>
    </Card>
  )
}
