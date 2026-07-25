'use client'

import { useEffect, useState, useTransition } from 'react'
import { useRouter } from 'next/navigation'
import { ChevronLeft, SearchX } from 'lucide-react'
import { DynamicIcon } from '@/lib/lucide-icon-map'
import { ExperienceCard } from '@/components/experiences/experience-card'
import { searchExperiencesAction } from '@/actions/search'
import type { CategoryFull } from '@/types'
import type { ExperienceSearchResult } from '@/types'

interface Props {
  category: CategoryFull
  subcategoryId?: string
  date?: string
  pax?: number
}

export function CategoryResultsClient({ category, subcategoryId, date, pax }: Props) {
  const router = useRouter()
  const [results, setResults] = useState<ExperienceSearchResult[]>([])
  const [isPending, startTransition] = useTransition()

  useEffect(() => {
    startTransition(async () => {
      const data = await searchExperiencesAction({
        categorySlug: category.slug,
        subcategoryId,
        date,
        pax,
      })
      setResults(data)
    })
  }, [category.slug, subcategoryId, date, pax])

  return (
    <div className="flex flex-col min-h-screen bg-background">
      {/* Header */}
      <div className="flex items-center gap-3 px-4 py-4 border-b border-border/50 bg-background sticky top-0 z-10">
        <button
          onClick={() => router.back()}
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
        <div className="w-8" />
      </div>

      {/* Content */}
      <main className="flex-1 px-4 py-4">
        {isPending ? (
          <div className="grid grid-cols-2 gap-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="rounded-2xl bg-muted animate-pulse h-48" />
            ))}
          </div>
        ) : results.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-20 gap-4 text-center">
            <SearchX className="h-12 w-12 text-muted-foreground/40" />
            <div>
              <p className="font-semibold text-foreground">Sin resultados</p>
              <p className="text-sm text-muted-foreground mt-1">
                No encontramos experiencias con estos filtros.
              </p>
            </div>
            <button
              onClick={() => router.back()}
              className="text-sm text-primary underline underline-offset-2"
            >
              Modificar búsqueda
            </button>
          </div>
        ) : (
          <>
            <p className="text-xs text-muted-foreground mb-3">
              {results.length} experiencia{results.length !== 1 ? 's' : ''} encontrada{results.length !== 1 ? 's' : ''}
            </p>
            <div className="grid grid-cols-2 gap-3">
              {results.map((exp) => (
                <ExperienceCard key={exp.id} experience={exp} />
              ))}
            </div>
          </>
        )}
      </main>
    </div>
  )
}
