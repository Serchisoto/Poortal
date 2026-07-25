import Link from 'next/link'
import { Clock } from 'lucide-react'
import { DynamicIcon } from '@/lib/lucide-icon-map'
import { cn } from '@/lib/utils'
import type { CategoryFull } from '@/types'

// Grid span pattern cycles through rows of [3 equal, 2 wide, 3 equal, 2 wide...]
const SPAN_PATTERN = [
  'col-span-2', 'col-span-2', 'col-span-2', // row: 3 equal
  'col-span-3', 'col-span-3',               // row: 2 wide
  'col-span-2', 'col-span-2', 'col-span-2', // row: 3 equal
  'col-span-3', 'col-span-3',               // row: 2 wide
]

interface CategoryGridProps {
  categories: CategoryFull[]
}

export function CategoryGrid({ categories }: CategoryGridProps) {
  if (categories.length === 0) return null

  return (
    <div className="px-4 py-2">
      <p className="text-[10px] font-semibold tracking-[0.18em] uppercase text-muted-foreground/60 mb-3 px-0.5">
        Explorar
      </p>
      <div className="grid grid-cols-6 gap-2">
        {categories.map((category, index) => {
          const span = SPAN_PATTERN[index % SPAN_PATTERN.length]
          const href = `/c/${category.slug}`

          if (category.is_coming_soon) {
            return (
              <Link
                key={category.id}
                href={href}
                className={cn(
                  span,
                  'group relative flex flex-col items-center justify-center gap-2',
                  'bg-card rounded-2xl border border-border/40 py-4 px-2',
                  'opacity-70 transition-all duration-150 active:scale-[0.97]'
                )}
              >
                <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-muted">
                  <DynamicIcon
                    name={category.icon ?? 'MapPin'}
                    className="h-5 w-5 text-muted-foreground"
                    strokeWidth={1.6}
                  />
                </span>
                <span className="text-[0.65rem] font-semibold text-muted-foreground/60 capitalize leading-none tracking-wide text-center">
                  {category.name}
                </span>
                {/* Coming soon badge */}
                <span className="absolute top-1.5 right-1.5 flex items-center gap-0.5 rounded-full bg-amber-100 px-1.5 py-0.5 text-[8px] font-semibold text-amber-600 dark:bg-amber-900/30 dark:text-amber-400">
                  <Clock className="h-2.5 w-2.5" />
                  Pronto
                </span>
              </Link>
            )
          }

          return (
            <Link
              key={category.id}
              href={href}
              className={cn(
                span,
                'group flex flex-col items-center justify-center gap-2',
                'bg-card rounded-2xl border border-border/60 py-4 px-2',
                'transition-all duration-150',
                'hover:border-primary/40 hover:bg-primary/5',
                'active:scale-[0.97]'
              )}
            >
              <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-2xl bg-primary/10 transition-colors group-hover:bg-primary/18">
                <DynamicIcon
                  name={category.icon ?? 'MapPin'}
                  className="h-5 w-5 text-primary"
                  strokeWidth={1.6}
                />
              </span>
              <span className="text-[0.65rem] font-semibold text-foreground/65 capitalize leading-none tracking-wide text-center">
                {category.name}
              </span>
            </Link>
          )
        })}
      </div>
    </div>
  )
}
