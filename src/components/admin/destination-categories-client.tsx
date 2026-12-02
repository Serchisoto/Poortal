'use client'

import { useState, useTransition } from 'react'
import {
  Plus, Pencil, Trash2, ChevronDown, ChevronUp,
  Zap, Layers, Clock, ToggleLeft, Settings2, X, Check,
} from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { Label } from '@/components/ui/label'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Textarea } from '@/components/ui/textarea'
import { IconPicker } from '@/components/admin/icon-picker'
import { DynamicIcon } from '@/lib/lucide-icon-map'
import { cn } from '@/lib/utils'
import { toast } from 'sonner'
import {
  createCategoryAction,
  updateCategoryAction,
  deleteCategoryAction,
  createSubcategoryAction,
  updateSubcategoryAction,
  deleteSubcategoryAction,
  toggleDestinationCategoryAction,
} from '@/actions/categories'
import type { CategoryFull, SubcategoryFull, AdvancedConfig } from '@/types'

// ─── Types ────────────────────────────────────────────────────────────────────

interface CategoryWithSubs extends CategoryFull {
  subcategories: SubcategoryFull[]
}

interface Props {
  destinationId: string
  enabledSlugs: string[]
  allCategories: CategoryWithSubs[]
}

// ─── Helper ───────────────────────────────────────────────────────────────────

function slugify(str: string) {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

// ─── Subcategory row ─────────────────────────────────────────────────────────

function SubcategoryRow({
  sub,
  onUpdate,
  onDelete,
}: {
  sub: SubcategoryFull
  onUpdate: (id: string, data: Partial<SubcategoryFull>) => Promise<void>
  onDelete: (id: string) => Promise<void>
}) {
  const [editing, setEditing] = useState(false)
  const [name, setName] = useState(sub.name)
  const [slug, setSlug] = useState(sub.slug)
  const [description, setDescription] = useState(sub.description ?? '')
  const [icon, setIcon] = useState(sub.icon ?? '')
  const [isPending, startTransition] = useTransition()

  function handleSave() {
    startTransition(async () => {
      await onUpdate(sub.id, { name, slug, description, icon })
      setEditing(false)
    })
  }

  if (!editing) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-border bg-muted/30 px-3 py-2.5">
        <div className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-primary/10">
          <DynamicIcon name={icon || 'MapPin'} className="h-3.5 w-3.5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-medium leading-none truncate">{sub.name}</p>
          <p className="text-xs text-muted-foreground mt-0.5 truncate">{sub.slug}</p>
        </div>
        <button onClick={() => setEditing(true)} className="p-1 text-muted-foreground hover:text-foreground">
          <Pencil className="h-3.5 w-3.5" />
        </button>
        <button onClick={() => startTransition(() => onDelete(sub.id))} disabled={isPending} className="p-1 text-muted-foreground hover:text-destructive">
          <Trash2 className="h-3.5 w-3.5" />
        </button>
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-primary/30 bg-card p-3 space-y-2">
      <div className="grid grid-cols-2 gap-2">
        <div>
          <Label className="text-xs">Nombre</Label>
          <Input
            value={name}
            onChange={(e) => { setName(e.target.value); setSlug(slugify(e.target.value)) }}
            className="h-8 text-sm mt-1"
          />
        </div>
        <div>
          <Label className="text-xs">Slug</Label>
          <Input value={slug} onChange={(e) => setSlug(e.target.value)} className="h-8 text-sm mt-1 font-mono" />
        </div>
      </div>
      <div>
        <Label className="text-xs">Descripción</Label>
        <Input value={description} onChange={(e) => setDescription(e.target.value)} className="h-8 text-sm mt-1" placeholder="Opcional" />
      </div>
      <div>
        <Label className="text-xs">Ícono</Label>
        <div className="mt-1">
          <IconPicker value={icon} onChange={setIcon} />
        </div>
      </div>
      <div className="flex gap-2 justify-end pt-1">
        <Button variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={isPending}>
          <X className="h-3.5 w-3.5 mr-1" /> Cancelar
        </Button>
        <Button size="sm" onClick={handleSave} disabled={isPending || !name || !slug}>
          <Check className="h-3.5 w-3.5 mr-1" /> Guardar
        </Button>
      </div>
    </div>
  )
}

// ─── Category card ────────────────────────────────────────────────────────────

function CategoryCard({
  cat,
  isEnabled,
  onToggleDestination,
  onUpdate,
  onDelete,
  onAddSub,
  onUpdateSub,
  onDeleteSub,
}: {
  cat: CategoryWithSubs
  isEnabled: boolean
  onToggleDestination: (slug: string, enabled: boolean) => Promise<void>
  onUpdate: (id: string, data: Parameters<typeof updateCategoryAction>[1]) => Promise<void>
  onDelete: (id: string) => Promise<void>
  onAddSub: (catId: string, data: { name: string; slug: string; description?: string; icon?: string }) => Promise<void>
  onUpdateSub: (id: string, data: Partial<SubcategoryFull>) => Promise<void>
  onDeleteSub: (id: string) => Promise<void>
}) {
  const [expanded, setExpanded] = useState(false)
  const [editing, setEditing] = useState(false)
  const [isPending, startTransition] = useTransition()

  // Edit fields
  const [name, setName] = useState(cat.name)
  const [slug, setSlug] = useState(cat.slug)
  const [description, setDescription] = useState(cat.description ?? '')
  const [icon, setIcon] = useState(cat.icon ?? '')
  const [flowType, setFlowType] = useState<'basic' | 'advanced'>(cat.flow_type)
  const [isComingSoon, setIsComingSoon] = useState(cat.is_coming_soon)
  const [isActive, setIsActive] = useState(cat.is_active)
  const [advConfig, setAdvConfig] = useState<AdvancedConfig>(cat.advanced_config ?? {})

  // New subcategory form
  const [addingSubcat, setAddingSubcat] = useState(false)
  const [subName, setSubName] = useState('')
  const [subSlug, setSubSlug] = useState('')
  const [subDesc, setSubDesc] = useState('')
  const [subIcon, setSubIcon] = useState('')

  function handleSaveCategory() {
    startTransition(async () => {
      await onUpdate(cat.id, {
        name, slug, description, icon, flow_type: flowType,
        is_active: isActive, is_coming_soon: isComingSoon,
        advanced_config: flowType === 'advanced' ? advConfig : {},
      })
      setEditing(false)
    })
  }

  function handleAddSub() {
    if (!subName || !subSlug) return
    startTransition(async () => {
      await onAddSub(cat.id, { name: subName, slug: subSlug, description: subDesc, icon: subIcon })
      setSubName(''); setSubSlug(''); setSubDesc(''); setSubIcon('')
      setAddingSubcat(false)
    })
  }

  return (
    <div className={cn(
      'rounded-2xl border bg-card transition-all',
      isEnabled ? 'border-border' : 'border-border/40 opacity-70'
    )}>
      {/* Card header */}
      <div className="flex items-center gap-3 p-4">
        <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10">
          <DynamicIcon name={cat.icon ?? 'MapPin'} className="h-5 w-5 text-primary" />
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <p className="text-sm font-semibold leading-none">{cat.name}</p>
            <span className={cn(
              'text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-md',
              cat.flow_type === 'advanced'
                ? 'bg-amber-100 text-amber-700 dark:bg-amber-900/30 dark:text-amber-400'
                : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-900/30 dark:text-emerald-400'
            )}>
              {cat.flow_type === 'advanced' ? 'Avanzado' : 'Básico'}
            </span>
            {cat.is_coming_soon && (
              <span className="text-[10px] font-semibold uppercase tracking-wide px-1.5 py-0.5 rounded-md bg-slate-100 text-slate-500">
                Próximamente
              </span>
            )}
          </div>
          <p className="text-xs text-muted-foreground mt-0.5 font-mono">/c/{cat.slug}</p>
        </div>
        <div className="flex items-center gap-2 shrink-0">
          {/* Active toggle for destination */}
          <Switch
            checked={isEnabled}
            onCheckedChange={(v) => startTransition(() => onToggleDestination(cat.slug, v))}
            disabled={isPending}
            aria-label={`Habilitar ${cat.name} en este destino`}
          />
          <button
            onClick={() => setExpanded((v) => !v)}
            className="p-1 text-muted-foreground hover:text-foreground"
          >
            {expanded ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
          </button>
        </div>
      </div>

      {/* Expanded body */}
      {expanded && (
        <div className="border-t border-border/50 px-4 pb-4 pt-3 space-y-4">
          {!editing ? (
            <>
              {cat.description && (
                <p className="text-xs text-muted-foreground">{cat.description}</p>
              )}
              <div className="flex gap-2 flex-wrap">
                <Button variant="outline" size="sm" onClick={() => setEditing(true)}>
                  <Settings2 className="h-3.5 w-3.5 mr-1.5" /> Editar categoría
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="text-destructive hover:text-destructive"
                  onClick={() => {
                    if (confirm(`¿Eliminar "${cat.name}"? Esta acción no se puede deshacer.`)) {
                      startTransition(() => onDelete(cat.id))
                    }
                  }}
                  disabled={isPending}
                >
                  <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Eliminar
                </Button>
              </div>

              {/* Subcategories */}
              <div>
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide mb-2">
                  Subcategorías ({cat.subcategories.length})
                </p>
                <div className="space-y-2">
                  {cat.subcategories.map((sub) => (
                    <SubcategoryRow
                      key={sub.id}
                      sub={sub}
                      onUpdate={onUpdateSub}
                      onDelete={onDeleteSub}
                    />
                  ))}
                </div>

                {addingSubcat ? (
                  <div className="mt-2 rounded-xl border border-primary/30 bg-card p-3 space-y-2">
                    <p className="text-xs font-semibold">Nueva subcategoría</p>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <Label className="text-xs">Nombre</Label>
                        <Input
                          value={subName}
                          onChange={(e) => { setSubName(e.target.value); setSubSlug(slugify(e.target.value)) }}
                          className="h-8 text-sm mt-1"
                          placeholder="Ej: Aventura"
                        />
                      </div>
                      <div>
                        <Label className="text-xs">Slug</Label>
                        <Input value={subSlug} onChange={(e) => setSubSlug(e.target.value)} className="h-8 text-sm mt-1 font-mono" />
                      </div>
                    </div>
                    <div>
                      <Label className="text-xs">Descripción</Label>
                      <Input value={subDesc} onChange={(e) => setSubDesc(e.target.value)} className="h-8 text-sm mt-1" placeholder="Opcional" />
                    </div>
                    <div>
                      <Label className="text-xs">Ícono</Label>
                      <div className="mt-1">
                        <IconPicker value={subIcon} onChange={setSubIcon} />
                      </div>
                    </div>
                    <div className="flex gap-2 justify-end pt-1">
                      <Button variant="ghost" size="sm" onClick={() => setAddingSubcat(false)} disabled={isPending}>
                        Cancelar
                      </Button>
                      <Button size="sm" onClick={handleAddSub} disabled={isPending || !subName || !subSlug}>
                        <Plus className="h-3.5 w-3.5 mr-1" /> Agregar
                      </Button>
                    </div>
                  </div>
                ) : (
                  <Button
                    variant="outline"
                    size="sm"
                    className="mt-2 w-full border-dashed"
                    onClick={() => setAddingSubcat(true)}
                  >
                    <Plus className="h-3.5 w-3.5 mr-1.5" /> Agregar subcategoría
                  </Button>
                )}
              </div>
            </>
          ) : (
            // Edit category form
            <div className="space-y-3">
              <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wide">Editar categoría</p>

              <div className="grid grid-cols-2 gap-2">
                <div>
                  <Label className="text-xs">Nombre</Label>
                  <Input value={name} onChange={(e) => setName(e.target.value)} className="h-8 text-sm mt-1" />
                </div>
                <div>
                  <Label className="text-xs">Slug (ruta: /c/slug)</Label>
                  <Input value={slug} onChange={(e) => setSlug(e.target.value)} className="h-8 text-sm mt-1 font-mono" />
                </div>
              </div>

              <div>
                <Label className="text-xs">Descripción</Label>
                <Textarea value={description} onChange={(e) => setDescription(e.target.value)} className="text-sm mt-1 resize-none" rows={2} placeholder="Opcional" />
              </div>

              <div>
                <Label className="text-xs">Ícono</Label>
                <div className="mt-1">
                  <IconPicker value={icon} onChange={setIcon} />
                </div>
              </div>

              {/* Flow type */}
              <div>
                <Label className="text-xs mb-2 block">Tipo de flujo</Label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    onClick={() => setFlowType('basic')}
                    className={cn(
                      'flex flex-col items-start gap-1 rounded-xl border-2 p-3 text-left transition-all',
                      flowType === 'basic' ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' : 'border-border hover:border-muted-foreground/30'
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <Layers className="h-4 w-4 text-emerald-600" />
                      <span className="text-sm font-semibold">Básico</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">Subcategoría → resultados directo</p>
                  </button>
                  <button
                    onClick={() => setFlowType('advanced')}
                    className={cn(
                      'flex flex-col items-start gap-1 rounded-xl border-2 p-3 text-left transition-all',
                      flowType === 'advanced' ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/20' : 'border-border hover:border-muted-foreground/30'
                    )}
                  >
                    <div className="flex items-center gap-1.5">
                      <Zap className="h-4 w-4 text-amber-600" />
                      <span className="text-sm font-semibold">Avanzado</span>
                    </div>
                    <p className="text-[11px] text-muted-foreground">Multi-paso con fecha y personas</p>
                  </button>
                </div>
              </div>

              {/* Advanced config */}
              {flowType === 'advanced' && (
                <div className="rounded-xl border border-amber-200 bg-amber-50/50 dark:border-amber-900/40 dark:bg-amber-900/10 p-3 space-y-3">
                  <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">Configuración avanzada</p>
                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <Label htmlFor={`ask-date-${cat.id}`} className="text-xs">Pedir fecha</Label>
                      <Switch
                        id={`ask-date-${cat.id}`}
                        checked={advConfig.askDate ?? true}
                        onCheckedChange={(v) => setAdvConfig((c) => ({ ...c, askDate: v }))}
                      />
                    </div>
                    <div className="flex items-center justify-between">
                      <Label htmlFor={`ask-pax-${cat.id}`} className="text-xs">Pedir personas</Label>
                      <Switch
                        id={`ask-pax-${cat.id}`}
                        checked={advConfig.askPax ?? true}
                        onCheckedChange={(v) => setAdvConfig((c) => ({ ...c, askPax: v }))}
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Pregunta de subcategoría</Label>
                      <Input
                        value={advConfig.subcategoryPrompt ?? ''}
                        onChange={(e) => setAdvConfig((c) => ({ ...c, subcategoryPrompt: e.target.value }))}
                        className="h-8 text-sm mt-1"
                        placeholder="¿Qué tipo buscas?"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Etiqueta de fecha</Label>
                      <Input
                        value={advConfig.dateLabel ?? ''}
                        onChange={(e) => setAdvConfig((c) => ({ ...c, dateLabel: e.target.value }))}
                        className="h-8 text-sm mt-1"
                        placeholder="¿Cuándo vas?"
                      />
                    </div>
                    <div>
                      <Label className="text-xs">Etiqueta de personas</Label>
                      <Input
                        value={advConfig.paxLabel ?? ''}
                        onChange={(e) => setAdvConfig((c) => ({ ...c, paxLabel: e.target.value }))}
                        className="h-8 text-sm mt-1"
                        placeholder="¿Cuántos van?"
                      />
                    </div>
                  </div>
                </div>
              )}

              {/* Toggles */}
              <div className="flex flex-col gap-2 pt-1">
                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                  <div className="flex items-center gap-2">
                    <ToggleLeft className="h-4 w-4 text-muted-foreground" />
                    <Label className="text-xs cursor-pointer">Categoría activa (visible en la app)</Label>
                  </div>
                  <Switch checked={isActive} onCheckedChange={setIsActive} />
                </div>
                <div className="flex items-center justify-between rounded-lg border px-3 py-2">
                  <div className="flex items-center gap-2">
                    <Clock className="h-4 w-4 text-muted-foreground" />
                    <Label className="text-xs cursor-pointer">Mostrar &ldquo;Próximamente&rdquo;</Label>
                  </div>
                  <Switch checked={isComingSoon} onCheckedChange={setIsComingSoon} />
                </div>
              </div>

              <div className="flex gap-2 justify-end pt-1">
                <Button variant="ghost" size="sm" onClick={() => setEditing(false)} disabled={isPending}>
                  <X className="h-3.5 w-3.5 mr-1" /> Cancelar
                </Button>
                <Button size="sm" onClick={handleSaveCategory} disabled={isPending || !name || !slug}>
                  <Check className="h-3.5 w-3.5 mr-1" /> Guardar
                </Button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  )
}

// ─── Main component ───────────────────────────────────────────────────────────

export function DestinationCategoriesClient({ destinationId, enabledSlugs, allCategories }: Props) {
  const [categories, setCategories] = useState<CategoryWithSubs[]>(allCategories)
  const [enabled, setEnabled] = useState<Set<string>>(new Set(enabledSlugs))
  const [isPending, startTransition] = useTransition()

  // Create new category form state
  const [addingCat, setAddingCat] = useState(false)
  const [newName, setNewName] = useState('')
  const [newSlug, setNewSlug] = useState('')
  const [newDesc, setNewDesc] = useState('')
  const [newIcon, setNewIcon] = useState('')
  const [newFlow, setNewFlow] = useState<'basic' | 'advanced'>('basic')

  // ── Handlers ──────────────────────────────────────────────────────────────

  async function handleToggleDestination(slug: string, isEnabled: boolean) {
    const result = await toggleDestinationCategoryAction(destinationId, slug, isEnabled)
    if (result.error) {
      toast.error(result.error)
    } else {
      setEnabled((prev) => {
        const next = new Set(prev)
        isEnabled ? next.add(slug) : next.delete(slug)
        return next
      })
      toast.success(isEnabled ? 'Habilitada en este destino' : 'Deshabilitada en este destino')
    }
  }

  async function handleCreateCategory() {
    if (!newName || !newSlug) return
    startTransition(async () => {
      const result = await createCategoryAction({
        name: newName, slug: newSlug, description: newDesc,
        icon: newIcon, flow_type: newFlow,
      })
      if (result.error) {
        toast.error(result.error)
      } else {
        toast.success('Categoría creada')
        setCategories((prev) => [...prev, {
          id: result.id!, name: newName, slug: newSlug,
          description: newDesc, icon: newIcon, flow_type: newFlow,
          is_active: true, is_coming_soon: false,
          advanced_config: {}, sort_order: prev.length,
          created_at: new Date().toISOString(),
          updated_at: new Date().toISOString(),
          subcategories: [],
        } as unknown as CategoryWithSubs])
        setNewName(''); setNewSlug(''); setNewDesc(''); setNewIcon(''); setNewFlow('basic')
        setAddingCat(false)
      }
    })
  }

  async function handleUpdateCategory(id: string, data: Parameters<typeof updateCategoryAction>[1]) {
    const result = await updateCategoryAction(id, data)
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success('Categoría actualizada')
      setCategories((prev) =>
        prev.map((c) => c.id === id ? { ...c, ...data } : c)
      )
    }
  }

  async function handleDeleteCategory(id: string) {
    const result = await deleteCategoryAction(id)
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success('Categoría eliminada')
      setCategories((prev) => prev.filter((c) => c.id !== id))
    }
  }

  async function handleAddSubcategory(
    catId: string,
    data: { name: string; slug: string; description?: string; icon?: string }
  ) {
    const result = await createSubcategoryAction({ category_id: catId, ...data })
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success('Subcategoría creada')
      setCategories((prev) =>
        prev.map((c) =>
          c.id === catId
            ? {
                ...c,
                subcategories: [
                  ...c.subcategories,
                  {
                    id: result.id!, category_id: catId,
                    name: data.name, slug: data.slug,
                    description: data.description ?? null,
                    icon: data.icon ?? null,
                    sort_order: c.subcategories.length,
                    is_active: true,
                    created_at: new Date().toISOString(),
                    updated_at: new Date().toISOString(),
                  } as unknown as SubcategoryFull,
                ],
              }
            : c
        )
      )
    }
  }

  async function handleUpdateSubcategory(id: string, data: Partial<SubcategoryFull>) {
    const result = await updateSubcategoryAction(id, data)
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success('Subcategoría actualizada')
      setCategories((prev) =>
        prev.map((c) => ({
          ...c,
          subcategories: c.subcategories.map((s) =>
            s.id === id ? { ...s, ...data } : s
          ),
        }))
      )
    }
  }

  async function handleDeleteSubcategory(id: string) {
    const result = await deleteSubcategoryAction(id)
    if (result.error) {
      toast.error(result.error)
    } else {
      toast.success('Subcategoría eliminada')
      setCategories((prev) =>
        prev.map((c) => ({
          ...c,
          subcategories: c.subcategories.filter((s) => s.id !== id),
        }))
      )
    }
  }

  // ── Render ────────────────────────────────────────────────────────────────

  return (
    <div className="space-y-4">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-sm font-medium">Categorías</p>
          <p className="text-xs text-muted-foreground mt-0.5">
            Gestiona las categorías globales y activa las que aparecen en este destino.
          </p>
        </div>
        <Button size="sm" onClick={() => setAddingCat(true)} disabled={addingCat}>
          <Plus className="h-3.5 w-3.5 mr-1.5" /> Nueva
        </Button>
      </div>

      {/* New category form */}
      {addingCat && (
        <div className="rounded-2xl border border-primary/30 bg-card p-4 space-y-3">
          <p className="text-sm font-semibold">Nueva categoría</p>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <Label className="text-xs">Nombre</Label>
              <Input
                value={newName}
                onChange={(e) => { setNewName(e.target.value); setNewSlug(slugify(e.target.value)) }}
                className="h-8 text-sm mt-1"
                placeholder="Ej: Nightlife"
              />
            </div>
            <div>
              <Label className="text-xs">Slug (ruta: /c/slug)</Label>
              <Input value={newSlug} onChange={(e) => setNewSlug(e.target.value)} className="h-8 text-sm mt-1 font-mono" placeholder="nightlife" />
            </div>
          </div>
          <div>
            <Label className="text-xs">Descripción</Label>
            <Input value={newDesc} onChange={(e) => setNewDesc(e.target.value)} className="h-8 text-sm mt-1" placeholder="Opcional" />
          </div>
          <div>
            <Label className="text-xs">Ícono</Label>
            <div className="mt-1">
              <IconPicker value={newIcon} onChange={setNewIcon} />
            </div>
          </div>
          <div>
            <Label className="text-xs mb-2 block">Tipo de flujo</Label>
            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setNewFlow('basic')}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-xl border-2 p-3 text-left transition-all',
                  newFlow === 'basic' ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-900/20' : 'border-border hover:border-muted-foreground/30'
                )}
              >
                <div className="flex items-center gap-1.5">
                  <Layers className="h-4 w-4 text-emerald-600" />
                  <span className="text-sm font-semibold">Básico</span>
                </div>
                <p className="text-[11px] text-muted-foreground">Subcategoría → resultados directo</p>
              </button>
              <button
                onClick={() => setNewFlow('advanced')}
                className={cn(
                  'flex flex-col items-start gap-1 rounded-xl border-2 p-3 text-left transition-all',
                  newFlow === 'advanced' ? 'border-amber-500 bg-amber-50 dark:bg-amber-900/20' : 'border-border hover:border-muted-foreground/30'
                )}
              >
                <div className="flex items-center gap-1.5">
                  <Zap className="h-4 w-4 text-amber-600" />
                  <span className="text-sm font-semibold">Avanzado</span>
                </div>
                <p className="text-[11px] text-muted-foreground">Multi-paso con fecha y personas</p>
              </button>
            </div>
          </div>
          <div className="flex gap-2 justify-end pt-1">
            <Button variant="ghost" size="sm" onClick={() => setAddingCat(false)} disabled={isPending}>
              Cancelar
            </Button>
            <Button size="sm" onClick={handleCreateCategory} disabled={isPending || !newName || !newSlug}>
              <Plus className="h-3.5 w-3.5 mr-1" /> Crear categoría
            </Button>
          </div>
        </div>
      )}

      {/* Category list */}
      <div className="space-y-3">
        {categories.map((cat) => (
          <CategoryCard
            key={cat.id}
            cat={cat}
            isEnabled={enabled.has(cat.slug)}
            onToggleDestination={handleToggleDestination}
            onUpdate={handleUpdateCategory}
            onDelete={handleDeleteCategory}
            onAddSub={handleAddSubcategory}
            onUpdateSub={handleUpdateSubcategory}
            onDeleteSub={handleDeleteSubcategory}
          />
        ))}
      </div>
    </div>
  )
}
