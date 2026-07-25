import { notFound } from 'next/navigation'
import { getCategoryBySlug } from '@/queries/categories'
import { CategoryResultsClient } from '@/components/category/category-results-client'

interface Props {
  params: Promise<{ slug: string }>
  searchParams: Promise<Record<string, string | string[] | undefined>>
}

export default async function CategoryResultsPage({ params, searchParams }: Props) {
  const { slug } = await params
  const sp = await searchParams

  const category = await getCategoryBySlug(slug)
  if (!category) notFound()

  const subcategoryId = typeof sp.sub === 'string' ? sp.sub : undefined
  const date = typeof sp.date === 'string' ? sp.date : undefined
  const pax = typeof sp.pax === 'string' ? parseInt(sp.pax, 10) : undefined

  return (
    <CategoryResultsClient
      category={category}
      subcategoryId={subcategoryId}
      date={date}
      pax={pax}
    />
  )
}
