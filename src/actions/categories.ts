'use server'

import { revalidatePath } from 'next/cache'
import { headers } from 'next/headers'
import { auth } from '@/lib/auth'
import prisma from '@/lib/prisma'
import type { AdvancedConfig } from '@/types'

async function verifyAdmin(): Promise<boolean> {
  const session = await auth.api.getSession({ headers: await headers() })
  if (!session?.user) return false
  const profile = await prisma.profiles.findFirst({
    where: { user_id: session.user.id },
    select: { role: true },
  })
  return profile?.role === 'admin'
}

function revalidateAll() {
  revalidatePath('/', 'layout')
  revalidatePath('/admin/destinations', 'layout')
}

// ─── CATEGORY CRUD ────────────────────────────────────────────────────────────

export async function createCategoryAction(data: {
  name: string
  slug: string
  description?: string
  icon?: string
  flow_type: 'basic' | 'advanced'
  advanced_config?: AdvancedConfig
  sort_order?: number
}): Promise<{ id?: string; error?: string }> {
  if (!(await verifyAdmin())) return { error: 'Sin permisos.' }

  // Check slug uniqueness
  const existing = await prisma.categories.findFirst({ where: { slug: data.slug } })
  if (existing) return { error: 'Ya existe una categoría con ese slug.' }

  // Use raw INSERT to include new columns the Prisma runtime model doesn't know about
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    INSERT INTO categories (name, slug, description, icon, flow_type, advanced_config, sort_order, is_active, is_coming_soon)
    VALUES (
      ${data.name},
      ${data.slug},
      ${data.description ?? null},
      ${data.icon ?? null},
      ${data.flow_type},
      ${JSON.stringify(data.advanced_config ?? {})}::jsonb,
      ${data.sort_order ?? 0},
      true,
      false
    )
    RETURNING id
  `

  revalidateAll()
  return { id: rows[0]?.id }
}

export async function updateCategoryAction(
  id: string,
  data: {
    name?: string
    slug?: string
    description?: string
    icon?: string
    flow_type?: 'basic' | 'advanced'
    is_active?: boolean
    is_coming_soon?: boolean
    advanced_config?: AdvancedConfig
    sort_order?: number
  }
): Promise<{ error?: string }> {
  if (!(await verifyAdmin())) return { error: 'Sin permisos.' }

  if (data.slug) {
    const existing = await prisma.categories.findFirst({
      where: { slug: data.slug, NOT: { id } },
    })
    if (existing) return { error: 'Ya existe una categoría con ese slug.' }
  }

  // Build SET clause dynamically to avoid touching columns we don't want to change
  const sets: string[] = []
  const vals: unknown[] = []
  let i = 1

  if (data.name !== undefined)          { sets.push(`name = $${i++}`)           ; vals.push(data.name) }
  if (data.slug !== undefined)          { sets.push(`slug = $${i++}`)           ; vals.push(data.slug) }
  if (data.description !== undefined)   { sets.push(`description = $${i++}`)    ; vals.push(data.description) }
  if (data.icon !== undefined)          { sets.push(`icon = $${i++}`)           ; vals.push(data.icon) }
  if (data.flow_type !== undefined)     { sets.push(`flow_type = $${i++}`)      ; vals.push(data.flow_type) }
  if (data.is_active !== undefined)     { sets.push(`is_active = $${i++}`)      ; vals.push(data.is_active) }
  if (data.is_coming_soon !== undefined){ sets.push(`is_coming_soon = $${i++}`) ; vals.push(data.is_coming_soon) }
  if (data.advanced_config !== undefined){sets.push(`advanced_config = $${i++}::jsonb`); vals.push(JSON.stringify(data.advanced_config)) }
  if (data.sort_order !== undefined)    { sets.push(`sort_order = $${i++}`)     ; vals.push(data.sort_order) }

  sets.push(`updated_at = now()`)

  if (sets.length === 1) return {} // only updated_at, nothing to do

  vals.push(id)
  await prisma.$executeRawUnsafe(
    `UPDATE categories SET ${sets.join(', ')} WHERE id = $${i}`,
    ...vals
  )

  revalidateAll()
  return {}
}

export async function deleteCategoryAction(id: string): Promise<{ error?: string }> {
  if (!(await verifyAdmin())) return { error: 'Sin permisos.' }

  const expCount = await prisma.experiences.count({ where: { category_id: id } })
  if (expCount > 0) {
    return { error: `No se puede eliminar: hay ${expCount} experiencia(s) usando esta categoría.` }
  }

  await prisma.categories.delete({ where: { id } })
  revalidateAll()
  return {}
}

// ─── SUBCATEGORY CRUD ─────────────────────────────────────────────────────────

export async function createSubcategoryAction(data: {
  category_id: string
  name: string
  slug: string
  description?: string
  icon?: string
  sort_order?: number
}): Promise<{ id?: string; error?: string }> {
  if (!(await verifyAdmin())) return { error: 'Sin permisos.' }

  const existing = await prisma.subcategories.findFirst({ where: { slug: data.slug } })
  if (existing) return { error: 'Ya existe una subcategoría con ese slug.' }

  // Use raw INSERT to include the `icon` column the Prisma runtime model doesn't know about
  const rows = await prisma.$queryRaw<{ id: string }[]>`
    INSERT INTO subcategories (category_id, name, slug, description, icon, sort_order, is_active)
    VALUES (
      ${data.category_id}::uuid,
      ${data.name},
      ${data.slug},
      ${data.description ?? null},
      ${data.icon ?? null},
      ${data.sort_order ?? 0},
      true
    )
    RETURNING id
  `

  revalidateAll()
  return { id: rows[0]?.id }
}

export async function updateSubcategoryAction(
  id: string,
  data: {
    name?: string
    slug?: string
    description?: string | null
    icon?: string | null
    is_active?: boolean
    sort_order?: number
  }
): Promise<{ error?: string }> {
  if (!(await verifyAdmin())) return { error: 'Sin permisos.' }

  const sets: string[] = []
  const vals: unknown[] = []
  let i = 1

  if (data.name !== undefined)        { sets.push(`name = $${i++}`)        ; vals.push(data.name) }
  if (data.slug !== undefined)        { sets.push(`slug = $${i++}`)        ; vals.push(data.slug) }
  if (data.description !== undefined) { sets.push(`description = $${i++}`) ; vals.push(data.description) }
  if (data.icon !== undefined)        { sets.push(`icon = $${i++}`)        ; vals.push(data.icon) }
  if (data.is_active !== undefined)   { sets.push(`is_active = $${i++}`)   ; vals.push(data.is_active) }
  if (data.sort_order !== undefined)  { sets.push(`sort_order = $${i++}`)  ; vals.push(data.sort_order) }

  sets.push(`updated_at = now()`)
  vals.push(id)

  await prisma.$executeRawUnsafe(
    `UPDATE subcategories SET ${sets.join(', ')} WHERE id = $${i}::uuid`,
    ...vals
  )

  revalidateAll()
  return {}
}

export async function deleteSubcategoryAction(id: string): Promise<{ error?: string }> {
  if (!(await verifyAdmin())) return { error: 'Sin permisos.' }

  const expCount = await prisma.experiences.count({ where: { subcategory_id: id } })
  if (expCount > 0) {
    return { error: `No se puede eliminar: hay ${expCount} experiencia(s) usando esta subcategoría.` }
  }

  await prisma.subcategories.delete({ where: { id } })
  revalidateAll()
  return {}
}

// ─── DESTINATION CATEGORY TOGGLE ─────────────────────────────────────────────

export async function toggleDestinationCategoryAction(
  destinationId: string,
  categorySlug: string,
  enabled: boolean
): Promise<{ error?: string }> {
  if (!(await verifyAdmin())) return { error: 'Sin permisos.' }

  const category = await prisma.categories.findFirst({ where: { slug: categorySlug } })
  if (!category) return { error: 'Categoría no encontrada.' }

  if (enabled) {
    await prisma.destination_categories.upsert({
      where: {
        destination_id_category_id: {
          destination_id: destinationId,
          category_id: category.id,
        },
      },
      create: { destination_id: destinationId, category_id: category.id },
      update: {},
    })
  } else {
    await prisma.destination_categories.deleteMany({
      where: { destination_id: destinationId, category_id: category.id },
    })
  }

  revalidatePath(`/admin/destinations/${destinationId}`)
  revalidatePath('/destinations', 'layout')
  return {}
}
