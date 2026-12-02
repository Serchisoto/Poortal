import { redirect, notFound } from 'next/navigation'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import { getProviderByAuthUserId } from '@/queries/providers'
import { getCategories } from '@/queries/categories'
import { getDestinations } from '@/queries/destinations'
import prisma from '@/lib/prisma'
import type { Experience } from '@/types'
import { ExperienceForm } from '@/components/provider/experience-form'
import { AvailabilityManager } from '@/components/provider/availability-manager'
import { ExperienceStatusCard } from '@/components/provider/experience-status-card'
import { TicketTypesManager } from '@/components/provider/ticket-types-manager'
import { getExperienceChecklist, getTicketCatalog } from '@/lib/tickets'
import { ExperienceWizardNav, parseWizardStep } from '@/components/provider/experience-wizard-nav'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import Link from 'next/link'
import { CheckCircle2, ChevronRight, Circle } from 'lucide-react'

export const metadata = {
  title: 'Editar Experiencia',
}

export default async function EditExperiencePage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ step?: string }>
}) {
  const { id } = await params
  const step = parseWizardStep((await searchParams).step)
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) redirect('/login')

  const provider = await getProviderByAuthUserId(session.user.id)
  if (!provider) redirect('/register/provider')

  const rawExperience = await prisma.experiences.findFirst({
    where: { id, provider_id: provider.id },
  })
  if (!rawExperience) notFound()

  const experience = {
    ...rawExperience,
    price_amount: Number(rawExperience.price_amount),
    meeting_point_lat: rawExperience.meeting_point_lat != null ? Number(rawExperience.meeting_point_lat) : null,
    meeting_point_lng: rawExperience.meeting_point_lng != null ? Number(rawExperience.meeting_point_lng) : null,
    average_rating: rawExperience.average_rating != null ? Number(rawExperience.average_rating) : null,
    created_at: rawExperience.created_at.toISOString(),
    updated_at: rawExperience.updated_at.toISOString(),
    published_at: rawExperience.published_at?.toISOString() ?? null,
  }

  const today = new Date()
  today.setHours(0, 0, 0, 0)

  const [categories, destinations, availabilityRows, imageRows, catalog] = await Promise.all([
    getCategories(),
    getDestinations(),
    prisma.experience_availability.findMany({
      where: { experience_id: id, date: { gte: today } },
      orderBy: [{ date: 'asc' }, { start_time: 'asc' }],
      include: { slot_inventory: true },
    }),
    prisma.experience_images.findMany({
      where: { experience_id: id },
      orderBy: { sort_order: 'asc' },
    }),
    getTicketCatalog(id),
  ])
  const checklist = await getExperienceChecklist(id)
  const doneSteps = checklist.filter((c) => c.done).map((c) => c.step)
  const baseHref = `/provider/experiences/${id}/edit`
  const nextHref = (n: number) => `${baseHref}?step=${n}`

  const subcategories = catalog.flatMap((t) =>
    t.subcategories.map((s) => ({
      id: s.id,
      label: catalog.length > 1 ? `${t.name_es} · ${s.name_es}` : s.name_es,
      basePrice: s.base_price,
    }))
  )

  const availability = availabilityRows.map((r) => ({
    id: r.id,
    date: r.date.toISOString().split('T')[0],
    start_time: r.start_time?.toISOString().slice(11, 16) ?? '',
    end_time: r.end_time?.toISOString().slice(11, 16) ?? null,
    total_spots: r.total_spots,
    booked_spots: r.booked_spots,
    is_blocked: r.is_blocked,
    inventory: r.slot_inventory.map((i) => ({
      subcategoryId: i.subcategory_id,
      stock: i.stock,
      booked: i.booked,
      priceOverride: i.price_override != null ? Number(i.price_override) : null,
    })),
  }))

  return (
    <div className="mx-auto max-w-3xl">
      <div className="mb-6">
        <h1 className="text-3xl font-bold">Editar Experiencia</h1>
        <p className="text-muted-foreground">
          {(experience as unknown as Experience).title}
        </p>
      </div>

      <ExperienceWizardNav current={step} baseHref={baseHref} doneSteps={doneSteps} />

      <div className="space-y-8">
        {(step === 1 || step === 2 || step === 3 || step === 6) && (
          <ExperienceForm
            key={step}
            step={step}
            nextHref={step === 6 ? undefined : nextHref(step + 1)}
            categories={categories}
            destinations={destinations}
            experience={experience as unknown as Experience}
            initialImages={imageRows.map((img) => ({
              id: img.id,
              url: img.url,
              alt_text: img.alt_text,
              sort_order: img.sort_order,
              is_cover: img.is_cover,
            }))}
          />
        )}

        {step === 4 && (
          <TicketTypesManager
            experienceId={id}
            catalog={catalog}
            currency={experience.price_currency}
          />
        )}

        {step === 5 && (
          <AvailabilityManager
            experienceId={id}
            availability={availability}
            subcategories={subcategories}
          />
        )}

        {(step === 4 || step === 5) && (
          <div className="flex justify-end">
            <Button asChild>
              <Link href={nextHref(step + 1)}>
                Continuar
                <ChevronRight className="ml-1 h-4 w-4" />
              </Link>
            </Button>
          </div>
        )}

        {step === 6 && (
          <>
            <Card>
              <CardHeader>
                <CardTitle>Revisión</CardTitle>
                <CardDescription>Completa estos puntos para enviar tu experiencia a aprobación.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-2">
                {checklist.map((c) => (
                  <Link
                    key={c.key}
                    href={nextHref(c.step)}
                    className="flex items-center justify-between rounded-md border p-3 text-sm hover:bg-accent"
                  >
                    <span className="flex items-center gap-2">
                      {c.done ? (
                        <CheckCircle2 className="h-4 w-4 text-green-600" />
                      ) : (
                        <Circle className="h-4 w-4 text-muted-foreground" />
                      )}
                      {c.label}
                    </span>
                    <span className="text-xs text-muted-foreground">Paso {c.step}</span>
                  </Link>
                ))}
              </CardContent>
            </Card>

            <ExperienceStatusCard
              experienceId={id}
              status={(experience as unknown as Experience).status}
            />
          </>
        )}
      </div>
    </div>
  )
}
