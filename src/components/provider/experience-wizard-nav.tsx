import Link from 'next/link'
import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export const WIZARD_STEPS = [
  { n: 1, label: 'Básicos' },
  { n: 2, label: 'Contenido y fotos' },
  { n: 3, label: 'Ubicación y logística' },
  { n: 4, label: 'Boletos' },
  { n: 5, label: 'Disponibilidad' },
  { n: 6, label: 'Políticas y revisión' },
] as const

export type WizardStep = (typeof WIZARD_STEPS)[number]['n']

export function parseWizardStep(raw: string | string[] | undefined): WizardStep {
  const n = Number(Array.isArray(raw) ? raw[0] : raw)
  return (WIZARD_STEPS.some((s) => s.n === n) ? n : 1) as WizardStep
}

/**
 * Pasos del wizard de experiencia (specs.md §5.3 TKT-04).
 * Sin `baseHref` (creación) solo el paso 1 está disponible.
 */
export function ExperienceWizardNav({
  current,
  baseHref,
  doneSteps = [],
}: {
  current: WizardStep
  baseHref?: string
  doneSteps?: number[]
}) {
  return (
    <nav aria-label="Pasos" className="mb-6 overflow-x-auto">
      <ol className="flex min-w-max gap-2">
        {WIZARD_STEPS.map((s) => {
          const isCurrent = s.n === current
          const isDone = doneSteps.includes(s.n)
          const content = (
            <span
              className={cn(
                'flex items-center gap-2 rounded-full border px-3 py-1.5 text-xs font-medium transition-colors',
                isCurrent
                  ? 'border-primary bg-primary text-primary-foreground'
                  : baseHref
                    ? 'hover:bg-accent'
                    : 'opacity-50'
              )}
            >
              <span
                className={cn(
                  'flex h-5 w-5 items-center justify-center rounded-full text-[10px]',
                  isCurrent ? 'bg-primary-foreground/20' : isDone ? 'bg-green-600 text-white' : 'bg-muted'
                )}
              >
                {isDone && !isCurrent ? <Check className="h-3 w-3" /> : s.n}
              </span>
              {s.label}
            </span>
          )
          return (
            <li key={s.n} aria-current={isCurrent ? 'step' : undefined}>
              {baseHref ? <Link href={`${baseHref}?step=${s.n}`}>{content}</Link> : content}
            </li>
          )
        })}
      </ol>
    </nav>
  )
}
