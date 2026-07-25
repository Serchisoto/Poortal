'use client'

import { useRouter } from 'next/navigation'
import { ChevronLeft } from 'lucide-react'
import { DynamicIcon } from '@/lib/lucide-icon-map'
import { cn } from '@/lib/utils'
import type { CategoryFull, SubcategoryFull } from '@/types'

interface Props {
  category: CategoryFull
  subcategories: SubcategoryFull[]
}

export function BasicCategoryPage({ category, subcategories }: Props) {
  const router = useRouter()

  function handleSubcategoryTap(sub: SubcategoryFull) {
    router.push(`/c/${category.slug}/results?sub=${sub.id}`)
  }

  function handleShowAll() {
    router.push(`/c/${category.slug}/results`)
  }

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
      <main className="flex-1 px-6 pt-6 pb-10">
        <div className="mb-6">
          <p className="text-sm font-semibold text-primary">Poortal:</p>
          <h2 className="text-lg font-semibold text-foreground">
            {subcategories.length > 0 ? '¿Qué tipo buscas?' : 'Explorando ' + category.name}
          </h2>
        </div>

        {subcategories.length > 0 ? (
          <div className="grid grid-cols-2 gap-4">
            {subcategories.map((sub) => (
              <button
                key={sub.id}
                onClick={() => handleSubcategoryTap(sub)}
                className={cn(
                  'flex flex-col items-center gap-3 rounded-2xl border-2 border-border bg-card p-5',
                  'transition-all active:scale-95 hover:border-primary/40 hover:bg-primary/5'
                )}
              >
                <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-primary/10">
                  <DynamicIcon
                    name={sub.icon ?? category.icon ?? 'MapPin'}
                    className="h-6 w-6 text-primary"
                    strokeWidth={1.6}
                  />
                </div>
                <span className="text-sm font-medium text-foreground text-center leading-tight">
                  {sub.name}
                </span>
                {sub.description && (
                  <span className="text-xs text-muted-foreground text-center leading-snug line-clamp-2">
                    {sub.description}
                  </span>
                )}
              </button>
            ))}

            {/* Show all option */}
            <button
              onClick={handleShowAll}
              className={cn(
                'flex flex-col items-center gap-3 rounded-2xl border-2 border-dashed border-border bg-muted/30 p-5',
                'transition-all active:scale-95 hover:border-primary/30 col-span-2'
              )}
            >
              <span className="text-sm font-medium text-muted-foreground">Ver todo en {category.name}</span>
            </button>
          </div>
        ) : (
          // No subcategories: go straight to results
          <div className="flex flex-col items-center gap-4 pt-8">
            <div className="flex h-20 w-20 items-center justify-center rounded-3xl bg-primary/10">
              <DynamicIcon name={category.icon ?? 'MapPin'} className="h-10 w-10 text-primary" strokeWidth={1.4} />
            </div>
            <button
              onClick={handleShowAll}
              className="mt-4 w-full rounded-full bg-primary text-primary-foreground py-4 text-base font-semibold active:scale-95 transition-transform"
            >
              Ver experiencias
            </button>
          </div>
        )}
      </main>
    </div>
  )
}
