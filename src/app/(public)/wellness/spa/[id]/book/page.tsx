import { redirect } from 'next/navigation'

// Flujo de reserva unificado con boletos por tipo/subcategoría (specs.md §5.3)
export default async function LegacyBookRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  redirect(`/experience/${id}/book`)
}
