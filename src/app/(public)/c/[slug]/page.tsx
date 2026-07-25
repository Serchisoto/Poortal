import { notFound } from 'next/navigation'
import { getCategoryBySlug, getSubcategories } from '@/queries/categories'
import { BasicCategoryPage } from '@/components/category/basic-category-page'
import { AdvancedCategoryFlow } from '@/components/category/advanced-category-flow'
import { ComingSoonPage } from '@/components/category/coming-soon-page'

interface Props {
  params: Promise<{ slug: string }>
}

export async function generateMetadata({ params }: Props) {
  const { slug } = await params
  const category = await getCategoryBySlug(slug)
  return {
    title: category ? `${category.name} — Poortal` : 'Categoría — Poortal',
  }
}

export default async function CategoryPage({ params }: Props) {
  const { slug } = await params

  const category = await getCategoryBySlug(slug)
  if (!category || !category.is_active) notFound()

  console.log('[v0] category:', category.slug, 'flow:', category.flow_type, 'coming_soon:', category.is_coming_soon, 'type:', typeof category.is_coming_soon)

  const subcategories = await getSubcategories(category.id)

  if (category.is_coming_soon) {
    return <ComingSoonPage category={category} />
  }

  if (category.flow_type === 'advanced') {
    return <AdvancedCategoryFlow category={category} subcategories={subcategories} />
  }

  return <BasicCategoryPage category={category} subcategories={subcategories} />
}
