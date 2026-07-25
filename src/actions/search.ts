'use server'

import { searchExperiences } from '@/queries/experiences'
import { getCategoryBySlug } from '@/queries/categories'
import type { ExperienceSearchResult } from '@/types'

export async function searchExperiencesAction(params: {
  q?: string
  category?: string
  categorySlug?: string
  subcategoryId?: string
  sort?: string
  date?: string
  pax?: number
}): Promise<ExperienceSearchResult[]> {
  let categoryId: string | undefined = undefined

  // Support both category (slug or id) and categorySlug params
  const catParam = params.categorySlug ?? params.category
  if (catParam) {
    const isUuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(catParam)
    if (isUuid) {
      categoryId = catParam
    } else {
      const cat = await getCategoryBySlug(catParam)
      if (cat) categoryId = cat.id
    }
  }

  return searchExperiences({
    searchQuery: params.q,
    categoryId,
    subcategoryId: params.subcategoryId,
    sortBy: params.sort,
  })
}
