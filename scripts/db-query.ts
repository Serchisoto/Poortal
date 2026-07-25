import prisma from '@/lib/prisma'

async function main() {
  const cats = await prisma.categories.findMany({ orderBy: { sort_order: 'asc' } })
  console.log('CATEGORIES:', JSON.stringify(cats, null, 2))
  const subs = await prisma.subcategories.findMany({ orderBy: [{ category_id: 'asc' }, { sort_order: 'asc' }] })
  console.log('SUBCATEGORIES:', JSON.stringify(subs, null, 2))
  await prisma.$disconnect()
}
main().catch(console.error)
