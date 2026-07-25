/**
 * Creates checho1497@hotmail.com / 123456! as a provider account.
 * Uses Better Auth's own hashPassword function so the hash format is correct.
 */
import { Client } from 'pg'
import crypto from 'crypto'
import { hashPassword } from 'better-auth/crypto'

const DB = process.env.DATABASE_URL
if (!DB) throw new Error('DATABASE_URL not set')

const c = new Client({ connectionString: DB })
await c.connect()

const EMAIL = 'checho1497@hotmail.com'
const NAME  = 'Checho'
const PASS  = '123456!'

// ── 1. Hash the password with Better Auth's own function ─────────────────────
const pwHash = await hashPassword(PASS)
console.log('[v0] Password hashed OK')

// ── 2. Upsert "user" ─────────────────────────────────────────────────────────
let userRow = await c.query('SELECT id FROM "user" WHERE email=$1', [EMAIL])
let userId

if (userRow.rows[0]) {
  userId = userRow.rows[0].id
  await c.query('UPDATE "user" SET name=$1, role=\'provider\' WHERE id=$2', [NAME, userId])
  await c.query(
    "UPDATE account SET password=$1 WHERE \"userId\"=$2 AND \"providerId\"='credential'",
    [pwHash, userId]
  )
  console.log('[v0] Updated existing user:', userId)
} else {
  const now = new Date().toISOString()
  userId = crypto.randomUUID()
  await c.query(
    'INSERT INTO "user" (id, name, email, "emailVerified", role, "createdAt", "updatedAt") VALUES ($1,$2,$3,true,\'provider\',$4,$4)',
    [userId, NAME, EMAIL, now]
  )
  await c.query(
    `INSERT INTO account ("id","accountId","providerId","userId","password","createdAt","updatedAt")
     VALUES ($1,$2,'credential',$3,$4,$5,$5)`,
    [crypto.randomUUID(), EMAIL, userId, pwHash, now]
  )
  console.log('[v0] Created user:', userId)
}

// ── 3. Upsert profiles row (by user_id OR email — email has unique key) ────────
let profRow = await c.query(
  'SELECT id FROM profiles WHERE user_id=$1 OR email=$2 ORDER BY user_id=$1 DESC LIMIT 1',
  [userId, EMAIL]
)
let profileId

if (profRow.rows[0]) {
  profileId = profRow.rows[0].id
  await c.query(
    'UPDATE profiles SET role=\'provider\', full_name=$1, email=$2, user_id=$3 WHERE id=$4',
    [NAME, EMAIL, userId, profileId]
  )
  console.log('[v0] Updated profile:', profileId)
} else {
  profileId = crypto.randomUUID()
  await c.query(
    'INSERT INTO profiles (id, user_id, email, full_name, role, phone) VALUES ($1,$2,$3,$4,\'provider\',$5)',
    [profileId, userId, EMAIL, NAME, '+52 998 000 0001']
  )
  console.log('[v0] Created profile:', profileId)
}

// ── 4. Upsert provider_profile ────────────────────────────────────────────────
const dest = await c.query("SELECT id FROM destinations WHERE slug='cancun'")
const destId = dest.rows[0]?.id ?? null
const cat = await c.query("SELECT id FROM categories WHERE slug='tours'")
const catId = cat.rows[0]?.id ?? null

let provRow = await c.query('SELECT id FROM provider_profiles WHERE user_id=$1', [profileId])
let providerId

if (provRow.rows[0]) {
  providerId = provRow.rows[0].id
  await c.query(
    `UPDATE provider_profiles SET
       business_name=$1, representative_name=$2, phone=$3, location=$4,
       category_id=$5, short_description=$6, status='active',
       legal_name=$7, full_address=$8, customer_phone=$9, website=$10
     WHERE id=$11`,
    [
      'Cancún Adventures MX', NAME, '+52 998 000 0001', 'Cancún, Quintana Roo',
      catId, 'Tour operator certificado. Tirolesas, cenotes, aventura en la selva maya.',
      'Cancún Adventures MX S.A. de C.V.', 'Blvd. Kukulcán km 12, Zona Hotelera, Cancún, Q.Roo 77500',
      '+52 998 000 0001', 'https://cancunadventures.mx', providerId,
    ]
  )
  console.log('[v0] Updated provider_profile:', providerId)
} else {
  providerId = crypto.randomUUID()
  await c.query(
    `INSERT INTO provider_profiles
       (id, user_id, destination_id, business_name, representative_name, phone, location,
        category_id, short_description, status, legal_name, full_address, customer_phone, website)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,'active',$10,$11,$12,$13)`,
    [
      providerId, profileId, destId,
      'Cancún Adventures MX', NAME, '+52 998 000 0001', 'Cancún, Quintana Roo',
      catId, 'Tour operator certificado. Tirolesas, cenotes, aventura en la selva maya.',
      'Cancún Adventures MX S.A. de C.V.', 'Blvd. Kukulcán km 12, Zona Hotelera, Cancún, Q.Roo 77500',
      '+52 998 000 0001', 'https://cancunadventures.mx',
    ]
  )
  console.log('[v0] Created provider_profile:', providerId)
}

// ── 5. Re-link seeded experience to this provider ─────────────────────────────
const expUpd = await c.query(
  "UPDATE experiences SET provider_id=$1 WHERE slug='tour-aventura-selva-cancun' RETURNING id",
  [providerId]
)
if (expUpd.rows[0]) {
  console.log('[v0] Re-linked experience', expUpd.rows[0].id, '→ provider', providerId)
}

await c.end()
console.log('[v0] Done.')
console.log('[v0] Login: checho1497@hotmail.com / 123456!')
