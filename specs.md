# Poortal — Product Specs

> **Versión:** 1.1 · **Fecha:** 2026-12-01 · **Owner:** Sergio Soto (ivolv lab)
> **Estado:** Borrador para revisión
> **Fuente:** auditoría del repo `Serchisoto/Poortal` (commit `a499950`) + PRD Provider Portal v3.0

---

## 1. Visión

Poortal es un **concierge digital y marketplace** que conecta a turistas con proveedores locales verificados (tours, transporte, comida, fiesta, mar, cultura, deportes, hospedaje, bienestar). El MVP lanza **solo en la Riviera Maya** (Cancún, Playa del Carmen, Tulum, Bacalar).

- **Modelo de negocio:** comisión por reserva (`PLATFORM_FEE_PERCENTAGE = 15%`, configurable por proveedor/categoría).
- **Pagos:** Stripe Connect (Express). El split es automático: la comisión va a Poortal y el resto al proveedor.
- **Idiomas:** ES + EN con i18n en toda la app de turista; portales de proveedor y admin en ES (EN opcional).

### 1.1 Objetivos MVP

| # | Objetivo | Métrica |
|---|----------|---------|
| O1 | Proveedores operando solos | ≥ 50 proveedores `active` con ≥ 1 experiencia publicada |
| O2 | Reservas pagadas end-to-end | Conversión checkout → pago ≥ 60% |
| O3 | Respuesta rápida del proveedor | Mediana de respuesta < 4 h; < 5% de órdenes expiradas |
| O4 | Operación sin fricción en sitio | ≥ 95% de los boletos validados por QR |

### 1.2 Fuera de alcance (MVP)

- Destinos fuera de la Riviera Maya.
- Apps nativas (la app es una PWA).
- Multi-moneda en cobro (se cobra en MXN; se muestra un precio estimado en USD).
- Concierge con IA conversacional (pasa a Fase 2, §12).

---

## 2. Roles

| Rol | Descripción | Rutas |
|-----|-------------|-------|
| `tourist` | Explora, reserva, paga y usa boletos. Puede comprar como invitado. | `/`, `/explore`, `/experience/*`, `/cart`, `/checkout`, `/wallet`, `/bookings`, `/profile` |
| `provider` | Gestiona su perfil, sus experiencias, slots, órdenes, la validación y sus finanzas | `/provider/*` |
| `admin` | Aprueba proveedores y experiencias, gestiona destinos y contenido, disputas, pagos y configuración | `/admin/*` |

Autenticación: Better Auth (email + password, reset de contraseña). Rutas protegidas en `src/proxy.ts`.

---

## 3. Categorías

Hay nueve categorías de primer nivel: **Tour, Ride, Food, Party, Sea, Culture, Sports, Stay, Wellness**. Las subcategorías viven en la tabla `subcategories`.

En el repo existen además las rutas `shopping`, `nightlife`, `rental` y `daylife`. **Decisión:**
- `nightlife` queda como subcategoría de Party.
- `rental` queda como subcategoría de Ride.
- `shopping` y `daylife` pasan a Fase 2.

Las categorías se activan por destino con `destination_categories.is_active` / `is_coming_soon`.

---

## 4. Estado actual (auditoría)

Leyenda: ✅ hecho · 🟡 parcial · ❌ falta

### 4.1 Turista

| Módulo | Estado | Notas |
|--------|--------|-------|
| Home + grid de categorías por destino | ✅ | `components/home`, `destination-store` |
| Explorar, búsqueda y filtros | ✅ | `/explore`, `actions/search.ts` |
| Páginas de categoría | 🟡 | Tours, Sea, Sports, Culture, Wellness y Stay con datos reales. **Mock:** `restaurants/[id]/book`, `wellness/spa/[id]/book`. **Lorem:** `stay/hotels/[id]`. **Coming soon:** Ride, Food, Shopping. Además hay un TODO en `restaurant-card.tsx` |
| Detalle de experiencia + selector de disponibilidad | ✅ | `availability-picker` |
| Carrito | 🟡 | La UI de "payment options" no está conectada |
| Checkout / pago | ❌ | Placeholder que dice "Fase 3" |
| Compra como invitado | ✅ | `guest-email-modal` |
| Wallet + boleto QR (boarding pass) | ✅ | `/wallet/[bookingId]` |
| Mis reservas y cancelación | 🟡 | La página existe; la cancelación del turista no ejecuta el reembolso real |
| Reseñas | ✅ | `actions/reviews.ts` + respuesta del proveedor |
| Guía del destino (info, colecciones, tips) | ✅ | `/destinations/[slug]/info` |
| i18n ES/EN | ❌ | Textos hardcodeados con ES y EN mezclados |

### 4.2 Proveedor

| Módulo | Estado | Notas |
|--------|--------|-------|
| Registro rápido → aprobación → perfil completo | ✅ | `provider_status`: `pending_review → approved_incomplete → active` |
| Documentos (KYC) | 🟡 | El modelo `provider_documents` existe; falta revisar el flujo de carga y de revisión |
| Wizard de experiencia | ✅ | 6 pasos; se crea como borrador y se envía a revisión con checklist (F1b) |
| Gestor de disponibilidad (slots) | ✅ | Cupo total por slot + stock y precio opcionales por boleto (F1a) |
| Órdenes: aceptar / rechazar | 🟡 | La acción manual existe; **no hay expiración a 24 h ni reembolso real** |
| Validador QR en navegador | ✅ | `html5-qrcode` |
| Notificaciones in-app | ✅ | Falta push/email en todos los eventos |
| Analytics | ✅ | `recharts` |
| Pagos / liquidaciones | ❌ | La UI existe, pero no hay Stripe Connect ni payouts |
| Cancelaciones | 🟡 | Registra el % de reembolso pero no lo ejecuta |
| Soporte | 🟡 | La UI existe; falta definir el canal |

### 4.3 Admin

| Módulo | Estado | Notas |
|--------|--------|-------|
| Dashboard | ✅ | |
| Aprobación de proveedores | ✅ | `provider-table` |
| Moderación de experiencias | ✅ | `experience-moderation` |
| Usuarios y roles | ✅ | |
| Destinos: categorías, portada, colecciones, info | ✅ | |
| Disputas | 🟡 | La UI existe; falta el flujo de resolución con reembolso |
| Pagos | 🟡 | Vista de solo lectura; falta conciliación con Stripe |
| Configuración | 🟡 | Falta: comisión por categoría, ventana de respuesta, políticas |

### 4.4 Plataforma

| Ítem | Estado |
|------|--------|
| Stripe (SDK, checkout, webhooks, Connect) | ❌ (el schema ya tiene `stripe_*` ids) |
| Jobs programados (expiración, recordatorios, liquidación) | ❌ |
| Emails transaccionales (Resend) | 🟡 solo existe la confirmación de reserva |
| i18n | ❌ |
| Tests | ❌ |
| README / docs de setup | ❌ (es el genérico de Next) |
| Higiene | `.DS_Store` commiteados; archivo `Landing` suelto |

---

## 5. Requisitos funcionales

Formato: `ID — requisito` + criterios de aceptación (CA).

### 5.1 Descubrimiento (turista)

- **TUR-01 — Selección de destino.** El turista elige el destino; la elección persiste en `destination-store` y en una cookie.
  - CA: las categorías y experiencias se filtran por destino; las categorías con `is_coming_soon` muestran un badge y no navegan a resultados.
- **TUR-02 — Búsqueda y filtros.** Se puede filtrar por texto, categoría, subcategoría, fecha, rango de precio, rating y duración.
  - CA: los resultados aparecen en < 500 ms (p95) con datos semilla; los filtros se reflejan en la URL.
- **TUR-03 — Páginas de categoría sin datos falsos.** Todas las páginas de categoría consumen `experiences` reales.
  - CA: no queda mock ni lorem; Food y Ride usan el mismo flujo genérico (`advanced-category-flow`) o el de su vertical.
- **TUR-04 — Detalle de experiencia.** Incluye galería, descripción, incluye/no incluye, punto de encuentro (mapa), política de cancelación, reseñas y proveedor.
  - CA: el selector muestra fecha → slot → **tipos y subcategorías de boleto** con su precio y stock restante (§5.3).

### 5.2 Reserva y pago (turista)

- **PAY-01 — Carrito multi-proveedor.** El carrito acepta ítems de distintos proveedores y experiencias.
  - CA: se crea **1 `booking`** con N `booking_items`; el stock queda en hold durante 15 min mientras se paga.
- **PAY-02 — Checkout con Stripe.** El checkout usa Stripe Payment Element (tarjeta, OXXO, Apple/Google Pay) en MXN.
  - CA: se crea un `PaymentIntent` con captura automática (**se cobra al pagar**, decisión D1). Si el proveedor rechaza o la orden expira, se reembolsa con PAY-05.
  - CA: `booking.status`: `pending_payment → paid` cuando llega el webhook `payment_intent.amount_capturable_updated` / `succeeded`.
- **PAY-03 — Webhook Stripe.** Corresponde a `/api/stripe/webhook`.
  - CA: verifica la firma; es idempotente (guarda `event.id`); maneja `payment_intent.*`, `charge.refunded`, `account.updated`, `transfer.*`, `payout.*` y `charge.dispute.*`.
  - CA: al recibir el pago, crea los registros `payments(type=charge)`, notifica al proveedor (in-app + email) y envía el recibo al turista.
- **PAY-04 — Aceptación.** Cuando el proveedor acepta, el boleto QR se activa. **No se transfiere todavía** (ver FIN-03).
  - CA: el cobro usa Stripe Connect *separate charges & transfers* con `transfer_group = booking_id`.
  - CA: monto a transferir = `subtotal − comisión` (15% por defecto). **Poortal absorbe el fee de Stripe** dentro de su comisión (D3). Se registran `payments(type=platform_fee)` y, al transferir, `payments(type=transfer)`.
- **PAY-05 — Reembolsos.** Se reembolsa automáticamente en estos casos: rechazo, expiración a 24 h (ORD-02), cancelación del turista según la política, o resolución de una disputa.
  - CA: se crea un `Refund` en Stripe (o se cancela el PaymentIntent si no se capturó); se guarda `stripe_refund_id` en `cancellations` y `payments(type=refund)`; se hace reverse transfer cuando aplique.
- **PAY-06 — Políticas de cancelación.** `flexible | moderate | strict` según `CANCELLATION_RULES`.
  - CA: el turista ve el monto a reembolsar antes de confirmar la cancelación.
- **PAY-07 — Créditos de plataforma.** Se usan `platform_credits` como compensación y como método de pago parcial.
  - CA: se aplican en el checkout antes del cobro; respetan `expires_at`.
- **PAY-08 — Invitados.** Un invitado puede comprar solo con su email; el boleto le llega por email con un link mágico a su wallet.

### 5.3 Boletos jerárquicos tipo cine (MVP)

El modelo es **Experiencia → Tipo de boleto → Subcategoría → precio y stock por slot**.

Ejemplo: Tour a Chichén Itzá → Tipo "Estándar" / "VIP" → Subcategoría "Adulto" / "Niño" / "INAPAM".

- **TKT-01 — Tipos.** El proveedor define 1..N `ticket_types` por experiencia (nombre ES/EN, descripción, qué incluye).
- **TKT-02 — Subcategorías.** Cada tipo tiene 1..N `ticket_subcategories` (nombre ES/EN, precio base, restricciones de edad, mínimo y máximo por orden).
- **TKT-03 — Stock y precio por slot.** Cada combinación (slot × subcategoría) tiene `price_override?` y `stock` independientes. El slot puede además tener un **cupo total** compartido opcional.
  - CA: no puede haber sobreventa bajo concurrencia (se usa `SELECT … FOR UPDATE` o un update condicional `booked < stock`).
- **TKT-04 — Wizard de 6 pasos.** Pasos: 1) Básicos, 2) Contenido y fotos, 3) Ubicación y logística, 4) Tipos y subcategorías de boleto, 5) Disponibilidad (reglas recurrentes + excepciones), 6) Políticas y revisión → se envía a `pending_review`.
- **TKT-05 — Boleto emitido.** Hay un `ticket` por `booking_item` con un desglose por subcategoría (p. ej. 2 adultos + 1 niño) y un QR único.

### 5.4 Órdenes (proveedor)

- **ORD-01 — Bandeja de órdenes pendientes.** Filtros por estado y fecha; muestra un contador de tiempo restante.
- **ORD-02 — Ventana de 24 h.** Si el proveedor no responde en 24 h (configurable en admin), la orden pasa a `expired`, se reembolsa al 100% y se notifica a ambas partes.
  - CA: un job corre cada 5 min (Vercel Cron → `/api/cron/expire-orders`, protegido con `CRON_SECRET`); hay recordatorios a T−12 h y T−2 h.
  - CA (D5): la ventana es `min(pago + 24 h, service_time − 2 h)`. Si la reserva llega con menos de 2 h de anticipación, solo procede con `auto_accept`. El wizard recomienda activar `auto_accept`.
- **ORD-03 — Aceptación automática opcional.** El proveedor puede activar `auto_accept` por experiencia.
- **ORD-04 — Rechazo con motivo.** El motivo es obligatorio; el reembolso es automático (PAY-05).
- **ORD-05 — Cancelación por proveedor.** El turista recibe reembolso al 100% + crédito de compensación; el evento cuenta en el score del proveedor.

### 5.5 Validación QR

- **VAL-01 — Escaneo en el navegador del portal.** No requiere app ni hardware extra.
  - CA: valida que la firma del QR sea correcta, que el boleto pertenezca al proveedor, que la fecha sea la del día (±tolerancia) y que el estado sea `active`. Al validar, marca `used` + `scanned_at`.
- **VAL-02 — Validación manual.** Se puede validar escribiendo el código del boleto como fallback.
- **VAL-03 — Validación parcial.** Un boleto de grupo puede marcar asistencia por persona.
- **VAL-04 — Offline básico.** Cola local de escaneos cuando no hay red y sincronización al reconectar (se puede bajar a Fase 2).
- QR: el payload se firma con HMAC (`ticket_id` + `exp`) para que no se pueda falsificar.

### 5.6 Onboarding y Stripe Connect (proveedor)

- **PRV-01 — Registro rápido.** Pide negocio, representante, teléfono, ubicación y categoría → estado `pending_review`.
- **PRV-02 — Aprobación admin.** Lleva a `approved_incomplete` y envía email de bienvenida.
- **PRV-03 — Perfil completo.** Pide razón social, RFC, dirección fiscal, horarios y documentos (INE, constancia de situación fiscal, comprobante de domicilio, permisos y seguros según la categoría).
- **PRV-04 — Stripe Connect Express.** Se completa con un account link y `stripe_onboarding_complete` se actualiza vía `account.updated`.
  - CA: el proveedor **no puede publicar** sin `charges_enabled && payouts_enabled`.
- **PRV-05 — Activación.** Cuando el perfil, los documentos aprobados y Stripe están completos, el estado pasa a `active`.

### 5.7 Finanzas y liquidaciones

- **FIN-01 — Dashboard del proveedor.** Muestra ventas brutas, comisión, neto, pendiente de liquidar, pagado y reembolsos por periodo.
- **FIN-02 — Liquidación.** Los payouts de Stripe son semanales o diarios según la configuración de la cuenta Express. Poortal registra `payout.paid` y lo muestra como liquidación.
- **FIN-03 — Transferencia D+1.** La transferencia al proveedor se libera **un día después de `service_date`**, con un job diario (D2). Así se cubren no-shows y disputas. No se transfieren los ítems con disputa abierta.
- **FIN-04 — Facturación (D4).** Poortal emite con **Facturapi** un CFDI **mensual** a cada proveedor por las comisiones del mes. El proveedor factura al turista cuando este lo pide (en el boleto se muestran sus datos de contacto fiscal).
- **FIN-05 — Conciliación admin.** Vista de todos los cargos, transfers, refunds y payouts con filtros y exportación a CSV.

### 5.8 Admin

- **ADM-01 — Configuración.** Comisión global, comisión por categoría o proveedor, ventana de respuesta, tolerancia de validación, políticas de cancelación por defecto.
- **ADM-02 — Disputas.** Cola de disputas abiertas por turistas o por Stripe (`charge.dispute.created`). Acciones: reembolso total/parcial, crédito, cerrar a favor del proveedor. Mantiene un log de evidencia.
- **ADM-03 — Score del proveedor.** Basado en tasa de aceptación, tiempo de respuesta, cancelaciones y rating. Si el score baja de un umbral, se marca y puede suspenderse.
- **ADM-04 — Auditoría.** Log de acciones admin (aprobaciones, cambios de rol, reembolsos).

### 5.9 Notificaciones

| Evento | Turista | Proveedor | Admin |
|--------|---------|-----------|-------|
| Nueva orden pagada | email (recibo) | in-app + email (+ WhatsApp F2) | — |
| Aceptada / rechazada / expirada | email + push | in-app | — |
| Recordatorio de respuesta T−12h / T−2h | — | email + in-app | — |
| Recordatorio de servicio T−24h | email + push | in-app | — |
| Cancelación / reembolso | email | in-app + email | — |
| Proveedor nuevo pendiente | — | — | email |
| Disputa abierta | email | email | email |
| Payout enviado | — | email | — |

Los emails se envían con Resend y las plantillas son bilingües según el `locale` del usuario.

### 5.10 i18n

- **I18N-01.** Usar `next-intl` con rutas `/{es|en}/…` y detección por `Accept-Language` + cookie.
- **I18N-02.** Todos los textos de UI se mueven a catálogos `messages/{es,en}.json`. No quedan strings hardcodeados.
- **I18N-03.** El contenido del proveedor (títulos, descripciones, nombres de boletos) tiene campos `_es` / `_en` (o tabla `translations`). **La IA traduce automáticamente** al guardar y el proveedor revisa y edita (D6). El contenido traducido sin revisar se marca como `machine_translated`.
- **I18N-04.** Fechas, moneda y números con `Intl` según el locale. El precio se cobra en MXN y se muestra un aproximado en USD.

---

## 6. Modelo de datos — cambios

Nuevas tablas:

```prisma
model ticket_types {
  id             String  @id @default(uuid()) @db.Uuid
  experience_id  String  @db.Uuid
  name_es        String
  name_en        String?
  description_es String?
  description_en String?
  sort_order     Int     @default(0)
  is_active      Boolean @default(true)
}

model ticket_subcategories {
  id             String  @id @default(uuid()) @db.Uuid
  ticket_type_id String  @db.Uuid
  name_es        String          // Adulto, Niño, INAPAM…
  name_en        String?
  base_price     Decimal @db.Decimal(10, 2)
  min_age        Int?
  max_age        Int?
  min_per_order  Int     @default(0)
  max_per_order  Int?
  sort_order     Int     @default(0)
}

model slot_inventory {          // stock y precio por slot × subcategoría
  id              String   @id @default(uuid()) @db.Uuid
  availability_id String   @db.Uuid
  subcategory_id  String   @db.Uuid
  stock           Int
  booked          Int      @default(0)
  price_override  Decimal? @db.Decimal(10, 2)
  @@unique([availability_id, subcategory_id])
}

model booking_item_lines {      // desglose del ítem
  id              String  @id @default(uuid()) @db.Uuid
  booking_item_id String  @db.Uuid
  subcategory_id  String  @db.Uuid
  quantity        Int
  unit_price      Decimal @db.Decimal(10, 2)
}

model stripe_events { id String @id; type String; processed_at DateTime @default(now()) }
model platform_settings { key String @id; value Json }
model audit_logs { id String @id @default(uuid()) @db.Uuid; actor_id String; action String; entity String; entity_id String; data Json?; created_at DateTime @default(now()) }
model inventory_holds { id String @id @default(uuid()) @db.Uuid; slot_inventory_id String @db.Uuid; quantity Int; booking_id String @db.Uuid; expires_at DateTime }
```

Cambios a tablas existentes:

- `booking_items`: + `expires_at`, + `auto_accepted Boolean`, + estado `expired` en `booking_item_status`.
- `experiences`: + `auto_accept`, + campos `_en`.
- `experience_availability`: `total_spots` pasa a ser un cupo opcional del slot; el stock real vive en `slot_inventory`.
- `profiles`: + `locale` (`es` | `en`).
- `provider_profiles`: + `commission_override`, + `score`.

Migración: cada experiencia existente recibe un tipo "General" con una subcategoría "General" que hereda `price` y `total_spots`.

---

## 7. Flujos clave

### 7.1 Reserva → pago → aceptación

```
Turista elige slot + líneas ─▶ hold de inventario (15 min)
   └▶ Checkout (PaymentIntent, manual capture) ─▶ webhook paid
        └▶ booking_item = pending (expires_at = +24h) ─▶ notifica proveedor
             ├─ Acepta ─▶ capture ─▶ ticket QR activo ─▶ email al turista
             ├─ Rechaza ─▶ cancel/refund ─▶ libera stock
             └─ Expira (cron) ─▶ cancel/refund ─▶ libera stock
Servicio ─▶ QR validado ─▶ completed ─▶ (D+1) transfer al proveedor ─▶ payout
```

### 7.2 Estados

- `booking_item`: `pending → confirmed → completed` · `pending → rejected | expired` · `confirmed → cancelled | disputed`
- `ticket`: `active → used | expired | cancelled`

---

## 8. API / jobs

| Endpoint | Tipo | Descripción |
|----------|------|-------------|
| `POST /api/stripe/webhook` | Webhook | PAY-03 |
| `POST /api/stripe/connect/link` | Action | Account link de onboarding y actualización |
| `GET /api/cron/expire-orders` | Cron 5 min | ORD-02, libera holds vencidos |
| `GET /api/cron/reminders` | Cron 15 min | Recordatorios de respuesta y de servicio |
| `GET /api/cron/release-transfers` | Cron diario | FIN-03 |
| `GET /api/cron/expire-tickets` | Cron diario | Marca los boletos vencidos |

Todos los crons validan `Authorization: Bearer ${CRON_SECRET}`.

---

## 9. Requisitos no funcionales

- **Soporte (D7):** WhatsApp Business + email (link y botón en el wallet, el portal y el footer). El chat dentro de la app pasa a Fase 2.
- **Seguridad:** verificación de rol en cada server action (no solo en `proxy.ts`); validación con Zod en todo input; firma HMAC en el QR; rate-limit en auth y checkout; no se guarda ningún dato de tarjeta (Stripe).
- **Concurrencia:** inventario con transacciones y bloqueo de fila; webhooks idempotentes.
- **Performance:** LCP < 2.5 s en 4G para home y detalle; imágenes optimizadas en GCS con `next/image`.
- **PWA:** manifest ya existe; falta service worker para el wallet offline (ver boletos sin red).
- **Accesibilidad:** WCAG 2.1 AA en el flujo de reserva.
- **Observabilidad:** logs estructurados, Sentry (o similar), alertas por fallos de webhook o cron.
- **Privacidad:** aviso de privacidad (LFPDPPP) y términos de servicio ES/EN; consentimiento de cookies.
- **Calidad:** tests unitarios (pricing, políticas, inventario), tests de integración para webhooks y E2E con Playwright del flujo reservar → pagar → aceptar → validar. CI en GitHub Actions (lint, typecheck, test).

---

## 10. Variables de entorno

Existentes: `DATABASE_URL`, `BETTER_AUTH_URL`, `NEXT_PUBLIC_APP_URL`, `GCS_BUCKET`, `GCS_SERVICE_ACCOUNT_KEY_B64`, `RESEND_API_KEY`, `RESEND_FROM_EMAIL`, `NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`.

Nuevas: `CRON_SECRET`, `QR_SIGNING_SECRET`, `STRIPE_CONNECT_WEBHOOK_SECRET`, `SENTRY_DSN`.

---

## 11. Plan de entrega

| Fase | Contenido | Dependencias |
|------|-----------|--------------|
| **F0 — Higiene** | README con setup, `.env.example`, quitar `.DS_Store` y `Landing`, CI (lint + typecheck), seeds | — |
| **F1 — Boletos jerárquicos** | **F1a ✅:** schema + migración §6, gestor de tipos/subcategorías, inventario por slot, selector en el detalle, reserva atómica con precios del servidor. **F1b:** ✅ desglose en wallet/órdenes/validador; ✅ flujo de reserva unificado (`/experience/[id]/book`) para tours, nightlife, rental, shows, restaurantes y spa; ✅ wizard de 6 pasos (borrador → checklist → revisión) | F0 |
| **F2 — Pagos** | Stripe SDK, checkout, webhook, Connect onboarding, captura, reembolsos | F1 |
| **F3 — Órdenes y jobs** | Ventana de 24 h, recordatorios, auto-accept, cancelaciones con reembolso real | F2 |
| **F4 — Finanzas y admin** | Liquidaciones, conciliación, disputas, configuración, score, auditoría | F2 |
| **F5 — Contenido real** | Quitar mocks y lorem, completar Food y Ride, fallback de validación | F1 |
| **F6 — i18n** | next-intl, catálogos, campos `_en`, emails bilingües | puede ir en paralelo desde F0 |
| **F7 — Hardening y lanzamiento** | Tests E2E, Sentry, PWA offline del wallet, legales, carga de ~75 proveedores del directorio | todo |

---

## 12. Fase 2 (post-MVP)

- **Concierge IA:** chat ES/EN que recomienda e itinera con el inventario real y agrega al carrito (tool-calling sobre `search` y `availability`).
- Notificaciones por WhatsApp al proveedor (aceptar/rechazar desde WhatsApp).
- Categorías Shopping y Daylife; paquetes multi-experiencia.
- App de validación offline completa y multi-staff por proveedor (roles operador/admin).
- Programa de afiliados (hoteles y concierges que refieren con comisión compartida).
- Nuevos destinos fuera de la Riviera Maya.

---

## 13. Decisiones tomadas (2026-12-01)

| # | Tema | Decisión | Trade-off aceptado |
|---|------|----------|--------------------|
| D1 | Cobro | Se cobra al pagar (captura automática); si hay rechazo o expiración se reembolsa automático | Stripe no devuelve su comisión en los reembolsos |
| D2 | Pago al proveedor | Transfer D+1 después del servicio | El proveedor espera más su flujo de caja |
| D3 | Comisión | 15% por defecto con override por categoría o proveedor; Poortal absorbe el fee de Stripe | Margen neto ~11% |
| D4 | CFDI | Facturapi, factura mensual de comisiones al proveedor | — |
| D5 | Ventana de respuesta | `min(24 h, service_time − 2 h)` + recomendar `auto_accept` | — |
| D6 | Traducción de contenido | IA automática + revisión del proveedor | — |
| D7 | Soporte | WhatsApp Business + email; chat in-app en Fase 2 | — |

Pendiente: validar con un contador el tratamiento fiscal (retenciones de plataformas digitales, Art. 113-A LISR) antes de lanzar.
