import { describe, expect, it } from 'vitest'
import { filterItems, formatMoney, type Stage } from '../src/order'
import { findOrder } from '../src/server/orders'
import order from '../src/server/order.json'

function getOrderView(stage: Stage) {
  const view = findOrder(order.number, stage)
  if (!view) throw new Error('Нет учебной заявки')
  return view
}

describe('Заявка №853933', () => {
  it('до подбора показывает только исходные товары без нулевых цен и счёта', () => {
    const view = getOrderView('received')
    expect(view).toMatchObject({
      matchedCount: 0,
      pendingCount: 10,
      unavailableCount: 0,
      totalKopecks: null,
      invoice: null,
      paymentStatus: null,
    })
    expect(view.items).toEqual(
      order.items.map(({ id, clientName, quantity, unit }) => ({
        id,
        clientName,
        quantity,
        unit,
        status: 'pending',
        supplierName: null,
        supplierSku: null,
        shippingEta: null,
        lineTotalKopecks: null,
        unitPriceKopecks: null,
      })),
    )
  })

  it('при подборе воспроизводит заявку и считает сумму в копейках по девяти строкам', () => {
    const view = getOrderView('matching')
    expect(view.items).toEqual(order.items)
    expect(view.items).toHaveLength(order.totalCount)
    expect(view).toMatchObject({
      matchedCount: 9,
      pendingCount: 1,
      unavailableCount: 0,
      totalKopecks: 13_178_600,
      invoice: { number: order.invoice.number },
    })
    expect(view.totalKopecks).toBe(order.totalKopecks)
    for (const item of view.items) {
      if (item.status === 'matched') {
        expect(item.lineTotalKopecks).toBe(item.quantity * item.unitPriceKopecks)
      }
    }
  })

  it.each(['review', 'approved'] as const)(
    'на этапе %s исключает недоступный товар без изменения счёта',
    (stage) => {
      const view = getOrderView(stage)
      expect(view).toMatchObject({
        matchedCount: 9,
        pendingCount: 0,
        unavailableCount: 1,
        totalKopecks: order.totalKopecks,
        invoice: { number: order.invoice.number },
      })
      expect(view.items[9]).toMatchObject({ id: 10, status: 'unavailable', lineTotalKopecks: null })
      expect(getOrderView('matching').items[9]?.status).toBe('pending')
    },
  )

  it('ищет по обеим формулировкам и артикулу с учётом фильтра', () => {
    const { items } = getOrderView('matching')
    expect(filterItems(items, 'all', ' нпвх ')).toEqual(items.slice(0, 2))
    expect(filterItems(items, 'matched', 'sinikon')).toEqual([items[0]])
    expect(filterItems(items, 'all', 'demo-009')).toEqual([items[8]])
    expect(filterItems(items, 'pending', 'ТРОЙНИК')).toEqual([items[9]])
    expect(filterItems(items, 'pending', 'DEMO')).toEqual([])
  })

  it('отделяет тысячи и показывает копейки только для дробных сумм', () => {
    expect(formatMoney(203_800)).toBe('2\u00a0038\u00a0₽')
    expect(formatMoney(13_178_600)).toBe('131\u00a0786\u00a0₽')
    expect(formatMoney(1234)).toBe('12,34\u00a0₽')
  })
})
