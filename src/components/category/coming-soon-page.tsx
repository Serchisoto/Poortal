'use client'

import { useRouter } from 'next/navigation'
import { ChevronLeft, Clock } from 'lucide-react'
import { DynamicIcon } from '@/lib/lucide-icon-map'
import type { CategoryFull } from '@/types'

interface Props {
  category: CategoryFull
}

export function ComingSoonPage({ category }: Props) {
  const router = useRouter()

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
      <main className="flex-1 flex flex-col items-center justify-center px-8 gap-6 text-center pb-20">
        <div className="relative">
          <div className="flex h-24 w-24 items-center justify-center rounded-3xl bg-primary/10">
            <DynamicIcon
              name={category.icon ?? 'MapPin'}
              className="h-12 w-12 text-primary"
              strokeWidth={1.4}
            />
          </div>
          <div className="absolute -bottom-2 -right-2 flex h-8 w-8 items-center justify-center rounded-full bg-amber-100 border-2 border-background">
            <Clock className="h-4 w-4 text-amber-600" />
          </div>
        </div>

        <div>
          <h2 className="text-xl font-bold text-foreground">{category.name}</h2>
          <p className="text-sm text-muted-foreground mt-1">Próximamente</p>
        </div>

        <p className="text-sm text-muted-foreground max-w-xs leading-relaxed">
          Estamos trabajando para traerte las mejores experiencias de{' '}
          <span className="font-medium text-foreground">{category.name}</span>.
          Vuelve pronto.
        </p>

        <button
          onClick={() => router.back()}
          className="mt-2 text-sm text-primary underline underline-offset-2"
        >
          Volver al inicio
        </button>
      </main>
    </div>
  )
}
