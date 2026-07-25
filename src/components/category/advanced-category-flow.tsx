'use client'

import { useState } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight, CalendarDays, Users, Check, Minus, Plus } from 'lucide-react'
import { DynamicIcon } from '@/lib/lucide-icon-map'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { cn } from '@/lib/utils'
import type { CategoryFull, SubcategoryFull } from '@/types'

type Step = 'subcategories' | 'date' | 'pax' | 'done'

interface Props {
  category: CategoryFull
  subcategories: SubcategoryFull[]
}

export function AdvancedCategoryFlow({ category, subcategories }: Props) {
  const router = useRouter()
  const config = category.advanced_config ?? {}

  const askSubs = subcategories.length > 0
  const askDate = config.askDate ?? true
  const askPax = config.askPax ?? true

  // Determine ordered steps
  const steps: Step[] = []
  if (askSubs) steps.push('subcategories')
  if (askDate) steps.push('date')
  if (askPax) steps.push('pax')
  steps.push('done')

  const [stepIndex, setStepIndex] = useState(0)
  const [selectedSubs, setSelectedSubs] = useState<string[]>([])
  const [date, setDate] = useState('')
  const [pax, setPax] = useState(2)

  const currentStep = steps[stepIndex]
  const today = new Date().toISOString().split('T')[0]

  function goNext() {
    if (stepIndex < steps.length - 1) {
      setStepIndex((i) => i + 1)
    } else {
      navigateToResults()
    }
  }

  function goBack() {
    if (stepIndex > 0) {
      setStepIndex((i) => i - 1)
    } else {
      router.back()
    }
  }

  function navigateToResults() {
    const params = new URLSearchParams()
    if (selectedSubs.length > 0) params.set('sub', selectedSubs[0]) // primary sub
    if (date) params.set('date', date)
    if (pax > 0) params.set('pax', String(pax))
    router.push(`/c/${category.slug}/results?${params.toString()}`)
  }

  function toggleSub(id: string) {
    setSelectedSubs((prev) =>
      prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]
    )
  }

  function canContinue() {
    if (currentStep === 'subcategories') return selectedSubs.length > 0
    if (currentStep === 'date') return !!date
    return true
  }

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-4 border-b border-border/50 bg-background sticky top-0 z-10">
        <button
          onClick={goBack}
          className="flex h-8 w-8 items-center justify-center rounded-full hover:bg-muted transition-colors"
          aria-label="Volver"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div className="flex-1 flex justify-center">
          <span className="flex items-center gap-2 rounded-full border bg-background px-5 py-1.5 text-sm font-semibold tracking-wide uppercase">
            {category.icon && <DynamicIcon name={category.icon} className="h-4 w-4 text-primary" />}
            {category.name}
          </span>
        </div>
        {/* Step indicator */}
        <div className="flex items-center gap-1 w-8 justify-end">
          {steps.filter(s => s !== 'done').map((_, i) => (
            <span
              key={i}
              className={cn(
                'h-1.5 rounded-full transition-all',
                i <= stepIndex ? 'bg-primary w-3' : 'bg-muted w-1.5'
              )}
            />
          ))}
        </div>
      </div>

      {/* Step content */}
      <main className="flex-1 px-6 pt-6 pb-36">
        {currentStep === 'subcategories' && (
          <div>
            <div className="mb-6">
              <p className="text-sm font-semibold text-primary">Poortal:</p>
              <h2 className="text-lg font-semibold text-foreground">
                {config.subcategoryPrompt ?? '¿Qué tipo buscas?'}
              </h2>
            </div>
            <div className="grid grid-cols-2 gap-4">
              {subcategories.map((sub) => {
                const isSelected = selectedSubs.includes(sub.id)
                return (
                  <button
                    key={sub.id}
                    onClick={() => toggleSub(sub.id)}
                    className={cn(
                      'relative flex flex-col items-center gap-3 rounded-2xl border-2 p-5 transition-all active:scale-95',
                      isSelected
                        ? 'border-primary bg-primary/5'
                        : 'border-border bg-card hover:border-primary/30'
                    )}
                  >
                    {isSelected && (
                      <div className="absolute top-2 right-2 flex h-5 w-5 items-center justify-center rounded-full bg-primary">
                        <Check className="h-3 w-3 text-primary-foreground" />
                      </div>
                    )}
                    <div className={cn(
                      'flex h-12 w-12 items-center justify-center rounded-xl',
                      isSelected ? 'bg-primary/15' : 'bg-primary/10'
                    )}>
                      <DynamicIcon
                        name={sub.icon ?? category.icon ?? 'MapPin'}
                        className={cn('h-6 w-6', isSelected ? 'text-primary' : 'text-muted-foreground')}
                        strokeWidth={1.6}
                      />
                    </div>
                    <span className={cn(
                      'text-sm font-medium text-center leading-tight',
                      isSelected ? 'text-foreground' : 'text-muted-foreground'
                    )}>
                      {sub.name}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        )}

        {currentStep === 'date' && (
          <div>
            <div className="mb-8">
              <p className="text-sm font-semibold text-primary">Poortal:</p>
              <h2 className="text-lg font-semibold text-foreground">
                {config.dateLabel ?? '¿Cuándo vas?'}
              </h2>
            </div>
            <label className="mb-2 flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <CalendarDays className="h-4 w-4" />
              Fecha
            </label>
            <Input
              type="date"
              value={date}
              onChange={(e) => setDate(e.target.value)}
              min={today}
              className="rounded-xl py-6 text-base"
            />
          </div>
        )}

        {currentStep === 'pax' && (
          <div>
            <div className="mb-8">
              <p className="text-sm font-semibold text-primary">Poortal:</p>
              <h2 className="text-lg font-semibold text-foreground">
                {config.paxLabel ?? '¿Cuántos van?'}
              </h2>
            </div>
            <label className="mb-2 flex items-center gap-2 text-sm font-medium text-muted-foreground">
              <Users className="h-4 w-4" />
              Personas
            </label>
            <div className="flex items-center gap-4 rounded-xl border p-4">
              <button
                onClick={() => setPax(Math.max(1, pax - 1))}
                className="flex h-10 w-10 items-center justify-center rounded-full border hover:bg-muted transition-colors"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="flex-1 text-center text-3xl font-semibold tabular-nums">
                {pax}
              </span>
              <button
                onClick={() => setPax(Math.min(20, pax + 1))}
                className="flex h-10 w-10 items-center justify-center rounded-full border hover:bg-muted transition-colors"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}
      </main>

      {/* Continue button */}
      <div className="fixed inset-x-0 bottom-20 px-6 pb-4 md:bottom-4">
        <Button
          onClick={goNext}
          disabled={!canContinue()}
          className="w-full rounded-full py-6 text-base font-semibold"
          size="lg"
        >
          {currentStep === 'pax' || (currentStep === 'date' && !askPax) || currentStep === 'done'
            ? `Buscar ${category.name}`
            : 'Continuar'}
          <ChevronRight className="ml-1 h-4 w-4" />
        </Button>
      </div>
    </div>
  )
}
