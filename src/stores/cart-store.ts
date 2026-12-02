"use client"

import { create } from 'zustand'
import { persist } from 'zustand/middleware'

export interface CartLine {
  subcategoryId: string
  label: string
  quantity: number
  /** Precio mostrado; el servidor recalcula al confirmar */
  unitPrice: number
}

export interface CartItem {
  experienceId: string
  availabilityId: string | null
  title: string
  shortDescription: string | null
  coverImageUrl: string | null
  providerName: string
  providerId: string
  quantity: number
  unitPrice: number
  currency: string
  serviceDate: string
  serviceTime: string | null
  pricingType: 'per_person' | 'per_group' | 'flat_rate'
  /** Desglose por subcategoría de boleto (F1). Sin lines = flujo legacy. */
  lines?: CartLine[]
}

/** Total mostrado de un ítem del carrito. */
export function cartItemTotal(item: CartItem): number {
  if (item.lines && item.lines.length > 0) {
    return item.lines.reduce((acc, l) => acc + l.unitPrice * l.quantity, 0)
  }
  return item.pricingType === 'per_person' ? item.unitPrice * item.quantity : item.unitPrice
}

function mergeLines(a: CartLine[] = [], b: CartLine[] = []): CartLine[] {
  const map = new Map(a.map((l) => [l.subcategoryId, { ...l }]))
  for (const l of b) {
    const cur = map.get(l.subcategoryId)
    if (cur) cur.quantity += l.quantity
    else map.set(l.subcategoryId, { ...l })
  }
  return [...map.values()]
}

interface CartState {
  items: CartItem[]
  addItem: (item: CartItem) => void
  removeItem: (experienceId: string, serviceDate: string) => void
  updateQuantity: (experienceId: string, serviceDate: string, quantity: number) => void
  clearCart: () => void
  getTotal: () => number
  getItemCount: () => number
}

export const useCartStore = create<CartState>()(
  persist(
    (set, get) => ({
      items: [],

      addItem: (item) => {
        set((state) => {
          // Check if item already exists for same experience + date
          const existingIndex = state.items.findIndex(
            (i) =>
              i.experienceId === item.experienceId &&
              i.serviceDate === item.serviceDate
          )

          if (existingIndex >= 0) {
            const prev = state.items[existingIndex]
            const updatedItems = [...state.items]
            // Otro horario del mismo día reemplaza la selección anterior
            if (prev.availabilityId !== item.availabilityId) {
              updatedItems[existingIndex] = item
              return { items: updatedItems }
            }
            updatedItems[existingIndex] = {
              ...prev,
              quantity: prev.quantity + item.quantity,
              lines: item.lines || prev.lines ? mergeLines(prev.lines, item.lines) : undefined,
            }
            return { items: updatedItems }
          }

          return { items: [...state.items, item] }
        })
      },

      removeItem: (experienceId, serviceDate) => {
        set((state) => ({
          items: state.items.filter(
            (i) =>
              !(i.experienceId === experienceId && i.serviceDate === serviceDate)
          ),
        }))
      },

      updateQuantity: (experienceId, serviceDate, quantity) => {
        if (quantity <= 0) {
          get().removeItem(experienceId, serviceDate)
          return
        }
        set((state) => ({
          items: state.items.map((i) =>
            i.experienceId === experienceId && i.serviceDate === serviceDate
              ? { ...i, quantity }
              : i
          ),
        }))
      },

      clearCart: () => set({ items: [] }),

      getTotal: () => {
        return get().items.reduce(
          (total, item) => total + cartItemTotal(item),
          0
        )
      },

      getItemCount: () => {
        return get().items.length
      },
    }),
    {
      name: 'poortal-cart',
    }
  )
)
