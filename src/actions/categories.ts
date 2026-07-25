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

  const category = await prisma.categories.create({
    data: {
      name: data.name,
      slug: data.slug,
      description: data.description ?? null,
      icon: data.icon ?? null,
      flow_type: data.flow_type,
      advanced_config: (data.advanced_config ?? {}) as object,
      sort_order: data.sort_order ?? 0,
      is_active: true,
      is_coming_soon: false,
    },
  })

  revalidateAll()
  return { id: category.id }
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

  // Check slug uniqueness if changing slug
  if (data.slug) {
    const existing = await prisma.categories.findFirst({
      where: { slug: data.slug, NOT: { id } },
    })
    if (existing) return { error: 'Ya existe una categoría con ese slug.' }
  }

  await prisma.categories.update({
    where: { id },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.slug !== undefined && { slug: data.slug }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.icon !== undefined && { icon: data.icon }),
      ...(data.flow_type !== undefined && { flow_type: data.flow_type }),
      ...(data.is_active !== undefined && { is_active: data.is_active }),
      ...(data.is_coming_soon !== undefined && { is_coming_soon: data.is_coming_soon }),
      ...(data.advanced_config !== undefined && { advanced_config: data.advanced_config as object }),
      ...(data.sort_order !== undefined && { sort_order: data.sort_order }),
      updated_at: new Date(),
    },
  })

  revalidateAll()
  return {}
}

export async function deleteCategoryAction(id: string): Promise<{ error?: string }> {
  if (!(await verifyAdmin())) return { error: 'Sin permisos.' }

  // Check if category has experiences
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

  const sub = await prisma.subcategories.create({
    data: {
      category_id: data.category_id,
      name: data.name,
      slug: data.slug,
      description: data.description ?? null,
      icon: data.icon ?? null,
      sort_order: data.sort_order ?? 0,
      is_active: true,
    },
  })

  revalidateAll()
  return { id: sub.id }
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

  await prisma.subcategories.update({
    where: { id },
    data: {
      ...(data.name !== undefined && { name: data.name }),
      ...(data.slug !== undefined && { slug: data.slug }),
      ...(data.description !== undefined && { description: data.description }),
      ...(data.icon !== undefined && { icon: data.icon }),
      ...(data.is_active !== undefined && { is_active: data.is_active }),
      ...(data.sort_order !== undefined && { sort_order: data.sort_order }),
      updated_at: new Date(),
    },
  })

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

// ─── DESTINATION CATEGORY TOGGLE (kept for backward compat) ──────────────────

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
