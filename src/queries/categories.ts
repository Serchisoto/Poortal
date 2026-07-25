import prisma from '@/lib/prisma'
import type { CategoryFull, SubcategoryFull } from '@/types'

export async function getCategories(): Promise<CategoryFull[]> {
  const rows = await prisma.categories.findMany({
    where: { is_active: true },
    orderBy: { sort_order: 'asc' },
  })
  return rows as unknown as CategoryFull[]
}

export async function getAllCategories(): Promise<CategoryFull[]> {
  const rows = await prisma.categories.findMany({
    orderBy: { sort_order: 'asc' },
  })
  return rows as unknown as CategoryFull[]
}

export async function getCategoryBySlug(slug: string): Promise<CategoryFull | null> {
  const row = await prisma.categories.findFirst({
    where: { slug },
  })
  return row as unknown as CategoryFull | null
}

export async function getSubcategoryBySlug(slug: string): Promise<SubcategoryFull | null> {
  const row = await prisma.subcategories.findFirst({
    where: { slug },
  })
  return row as unknown as SubcategoryFull | null
}

export async function getSubcategories(categoryId: string): Promise<SubcategoryFull[]> {
  const rows = await prisma.subcategories.findMany({
    where: { category_id: categoryId, is_active: true },
    orderBy: { sort_order: 'asc' },
  })
  return rows as unknown as SubcategoryFull[]
}
