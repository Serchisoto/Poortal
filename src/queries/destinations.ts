import prisma from '@/lib/prisma'
import type { Destination, CategoryFull } from '@/types'

export async function getDestinations(): Promise<Destination[]> {
  const rows = await prisma.destinations.findMany({
    where: { is_active: true },
    orderBy: { name: 'asc' },
  })
  return rows as unknown as Destination[]
}

export async function getDestinationBySlug(slug: string): Promise<Destination | null> {
  const row = await prisma.destinations.findFirst({
    where: { slug, is_active: true },
  })
  return row as unknown as Destination | null
}

export async function getDestinationCategories(destinationId: string): Promise<CategoryFull[]> {
  return prisma.$queryRaw<CategoryFull[]>`
    SELECT c.id, c.name, c.slug, c.description, c.icon, c.sort_order,
           c.is_active, c.flow_type, c.is_coming_soon, c.advanced_config,
           c.created_at, c.updated_at
    FROM categories c
    JOIN destination_categories dc ON dc.category_id = c.id
    WHERE dc.destination_id = ${destinationId}
      AND c.is_active = true
    ORDER BY c.sort_order ASC
  `
}
