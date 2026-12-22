import { createHash } from 'node:crypto'
import { itemSchema, orderSchema, type Item, type Stage, type OrderView } from '../order'
import source from './order.json'

const positions = source.items.map((item) => itemSchema.parse(item))

function getItem(item: Item, stage: Stage): Item {
  if (stage !== 'received' && item.status === 'matched') {
    return { ...item, lineTotalKopecks: item.quantity * item.unitPriceKopecks }
  }

  return {
    id: item.id,
    clientName: item.clientName,
    quantity: item.quantity,
    unit: item.unit,
    status: stage === 'review' || stage === 'approved' ? 'unavailable' : 'pending',
    supplierName: null,
    supplierSku: null,
    unitPriceKopecks: null,
    lineTotalKopecks: null,
    shippingEta: null,
  }
}

// Each request selects a snapshot. Demo users never share mutable order state.
export function findOrder(number: string, stage: Stage): OrderView | null {
  if (number !== source.number) return null

  const items = positions.map((item) => getItem(item, stage))
  const matched = items.filter((item) => item.status === 'matched')
  const hasInvoice = matched.length > 0
  const url = '/api/orders/' + number + '/invoice?stage=' + stage
  return orderSchema.parse({
    number,
    stage,
    revision: createHash('sha256').update(JSON.stringify({ number, stage, items })).digest('hex'),
    currency: source.currency,
    payer: source.payer,
    items,
    matchedCount: matched.length,
    pendingCount: items.filter((item) => item.status === 'pending').length,
    unavailableCount: items.filter((item) => item.status === 'unavailable').length,
    totalKopecks: hasInvoice ? matched.reduce((sum, item) => sum + item.lineTotalKopecks, 0) : null,
    paymentStatus: hasInvoice ? source.paymentStatus : null,
    invoice: hasInvoice ? { ...source.invoice, url, downloadUrl: url + '&download=1' } : null,
  })
}
