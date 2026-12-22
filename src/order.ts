import { z } from 'zod'

export const stages = ['received', 'matching', 'review', 'approved'] as const
export const stageSchema = z.enum(stages)
export type Stage = z.infer<typeof stageSchema>

const position = z.object({
  id: z.int().positive(),
  clientName: z.string(),
  quantity: z.number().positive(),
  unit: z.string(),
})

export const itemSchema = z.discriminatedUnion('status', [
  position.extend({
    status: z.literal('matched'),
    supplierName: z.string(),
    supplierSku: z.string(),
    unitPriceKopecks: z.int().nonnegative(),
    lineTotalKopecks: z.int().nonnegative(),
    shippingEta: z.string().nullable(),
  }),
  position.extend({
    status: z.enum(['pending', 'unavailable']),
    supplierName: z.null(),
    supplierSku: z.null(),
    unitPriceKopecks: z.null(),
    lineTotalKopecks: z.null(),
    shippingEta: z.null(),
  }),
])

export const orderSchema = z.object({
  number: z.string(),
  stage: stageSchema,
  revision: z.string(),
  currency: z.literal('RUB'),
  paymentStatus: z.enum(['unpaid', 'paid']).nullable(),
  payer: z.object({
    name: z.string(),
    inn: z.string(),
    kpp: z.string(),
    address: z.string(),
    email: z.string(),
    note: z.string(),
  }),
  items: z.array(itemSchema),
  matchedCount: z.int().nonnegative(),
  pendingCount: z.int().nonnegative(),
  unavailableCount: z.int().nonnegative(),
  totalKopecks: z.int().nonnegative().nullable(),
  invoice: z
    .object({
      number: z.string(),
      filename: z.string(),
      url: z.string().startsWith('/api/orders/'),
      downloadUrl: z.string().startsWith('/api/orders/'),
      note: z.string(),
    })
    .nullable(),
})

export type OrderView = z.infer<typeof orderSchema>
export type Item = OrderView['items'][number]
export type Filter = 'all' | Item['status']

export function filterItems(items: readonly Item[], filter: Filter, query: string) {
  const search = query.trim().toLowerCase()
  return items.filter((item) => {
    if (filter !== 'all' && item.status !== filter) return false
    return [item.clientName, item.supplierName, item.supplierSku].some((value) =>
      value?.toLowerCase().includes(search),
    )
  })
}

const rubles = new Intl.NumberFormat('ru-RU', {
  style: 'currency',
  currency: 'RUB',
  minimumFractionDigits: 0,
  maximumFractionDigits: 2,
})

export function formatMoney(kopecks: number) {
  return rubles.format(kopecks / 100)
}
