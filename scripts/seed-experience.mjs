import pg from 'pg'
const { Client } = pg

const c = new Client({ connectionString: process.env.DATABASE_URL })
await c.connect()

const catId = (await c.query("SELECT id FROM categories WHERE slug='tours'")).rows[0].id
const destId = (await c.query("SELECT id FROM destinations WHERE slug='cancun'")).rows[0].id
const subId = (await c.query("SELECT id FROM subcategories WHERE slug='adventure' LIMIT 1")).rows[0]?.id || null
const provId = (await c.query('SELECT id FROM provider_profiles LIMIT 1')).rows[0].id

console.log('[v0] provider:', provId, 'cat:', catId, 'dest:', destId)

const exp = await c.query(`
  INSERT INTO experiences (
    provider_id, category_id, subcategory_id, destination_id,
    title, slug, description, short_description,
    highlights, includes, requirements, meeting_point,
    duration_minutes, max_capacity, min_capacity,
    pricing_type, price_amount, cancellation_policy, status
  ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$19)
  ON CONFLICT DO NOTHING
  RETURNING id
`, [
  provId, catId, subId, destId,
  'Tour de Aventura en la Selva Cancún',
  'tour-aventura-selva-cancun',
  'Descubre la magia de la selva maya. Tirolesas, rappel y cenotes con guías certificados en plena naturaleza cancunense.',
  'Tirolesas, rappel y cenotes en la selva maya.',
  ['Tirolesa de 200m sobre la selva', 'Rappel en cascada natural', 'Nado en cenote azul', 'Guía certificado incluido'],
  ['Transporte de hotel', 'Equipo de seguridad completo', 'Snack y agua', 'Seguro de viajero'],
  ['Saber nadar (básico)', 'Mínimo 8 años de edad', 'Peso máximo 120kg'],
  'Hotel Zone km 12, Cancún',
  240, 20, 2,
  'per_person', 1200.00, 'flexible', 'active'
])

let expId = exp.rows[0]?.id
if (!expId) {
  // Already exists - fetch it
  const existing = await c.query("SELECT id FROM experiences WHERE slug='tour-aventura-selva-cancun'")
  expId = existing.rows[0]?.id
  if (!expId) { console.error('Could not find or create experience'); await c.end(); process.exit(1) }
  console.log('[v0] Using existing expId:', expId)
} else {
  console.log('[v0] Created expId:', expId)
}

await c.query('DELETE FROM experience_images WHERE experience_id=$1', [expId])
await c.query(`
  INSERT INTO experience_images (experience_id, url, alt_text, sort_order, is_cover) VALUES
  ($1, 'https://images.unsplash.com/photo-1544551763-46a013bb70d5?w=800', 'Aventura selva', 0, true),
  ($1, 'https://images.unsplash.com/photo-1506905925346-21bda4d32df4?w=800', 'Cenote', 1, false),
  ($1, 'https://images.unsplash.com/photo-1601024445121-e294d1aacf91?w=800', 'Tirolesa', 2, false)
`, [expId])
console.log('[v0] Images OK')

await c.query('DELETE FROM experience_availability WHERE experience_id=$1', [expId])
for (let i = 1; i <= 10; i++) {
  const d = new Date()
  d.setDate(d.getDate() + i)
  const ds = d.toISOString().split('T')[0]
  for (const [s, e] of [['09:00', '13:00'], ['14:00', '18:00']]) {
    await c.query(
      'INSERT INTO experience_availability (experience_id,date,start_time,end_time,total_spots,booked_spots,is_blocked) VALUES ($1,$2,$3,$4,20,0,false)',
      [expId, ds, s, e]
    )
  }
}
console.log('[v0] Availability OK (20 slots)')

await c.end()
