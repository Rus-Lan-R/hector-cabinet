import { orderSchema, type OrderView, type Stage } from './order'

export class ProposalChanged extends Error {}

async function requestOrder(url: string, init: RequestInit, signal: AbortSignal) {
  const response = await fetch(url, {
    ...init,
    cache: 'no-store',
    signal: AbortSignal.any([signal, AbortSignal.timeout(15000)]),
  })
  if (response.status === 409) throw new ProposalChanged()
  if (!response.ok) throw new Error('Order API HTTP ' + response.status)
  return orderSchema.parse(await response.json())
}

export function orderUrl(number: string, stage?: Stage) {
  const url = '/api/orders/' + encodeURIComponent(number)
  return stage ? url + '?stage=' + stage : url
}

export function loadOrder(number: string, signal: AbortSignal, stage?: Stage) {
  return requestOrder(orderUrl(number, stage), {}, signal)
}

export function approveOrder(order: OrderView, signal: AbortSignal) {
  return requestOrder(
    orderUrl(order.number) + '/approve',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ revision: order.revision }),
    },
    signal,
  )
}
