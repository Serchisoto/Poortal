import prisma from '@/lib/prisma'
import type { CategoryFull, SubcategoryFull } from '@/types'

// All category queries use $queryRaw to bypass the stale Prisma runtime
// model that was baked before the new columns (flow_type, is_coming_soon,
// advanced_config, subcategories.icon) were added via ALTER TABLE.

export async function getCategories(): Promise<CategoryFull[]> {
  return prisma.$queryRaw<CategoryFull[]>`
    SELECT id, name, slug, description, icon, sort_order,
           is_active, flow_type, is_coming_soon, advanced_config,
           created_at, updated_at
    FROM categories
    WHERE is_active = true
    ORDER BY sort_order ASC
  `
}

export async function getAllCategories(): Promise<CategoryFull[]> {
  return prisma.$queryRaw<CategoryFull[]>`
    SELECT id, name, slug, description, icon, sort_order,
           is_active, flow_type, is_coming_soon, advanced_config,
           created_at, updated_at
    FROM categories
    ORDER BY sort_order ASC
  `
}

export async function getCategoryBySlug(slug: string): Promise<CategoryFull | null> {
  const rows = await prisma.$queryRaw<CategoryFull[]>`
    SELECT id, name, slug, description, icon, sort_order,
           is_active, flow_type, is_coming_soon, advanced_config,
           created_at, updated_at
    FROM categories
    WHERE slug = ${slug}
    LIMIT 1
  `
  return rows[0] ?? null
}

export async function getSubcategoryBySlug(slug: string): Promise<SubcategoryFull | null> {
  const rows = await prisma.$queryRaw<SubcategoryFull[]>`
    SELECT id, category_id, name, slug, description, icon,
           sort_order, is_active, created_at, updated_at
    FROM subcategories
    WHERE slug = ${slug}
    LIMIT 1
  `
  return rows[0] ?? null
}

export async function getSubcategories(categoryId: string): Promise<SubcategoryFull[]> {
  return prisma.$queryRaw<SubcategoryFull[]>`
    SELECT id, category_id, name, slug, description, icon,
           sort_order, is_active, created_at, updated_at
    FROM subcategories
    WHERE category_id = ${categoryId}
      AND is_active = true
    ORDER BY sort_order ASC
  `
}

/** Used by the admin builder — returns all categories with their subcategories nested. */
export async function getAllCategoriesWithSubs() {
  const cats = await prisma.$queryRaw<CategoryFull[]>`
    SELECT id, name, slug, description, icon, sort_order,
           is_active, flow_type, is_coming_soon, advanced_config,
           created_at, updated_at
    FROM categories
    ORDER BY sort_order ASC
  `

  const subs = await prisma.$queryRaw<SubcategoryFull[]>`
    SELECT id, category_id, name, slug, description, icon,
           sort_order, is_active, created_at, updated_at
    FROM subcategories
    ORDER BY category_id, sort_order ASC
  `

  return cats.map((c) => ({
    ...c,
    subcategories: subs.filter((s) => s.category_id === c.id),
  }))
}
