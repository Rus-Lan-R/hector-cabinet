import type { OrderView, Item } from './order'

function rubles(value: number | null) {
  return value === null ? '' : (value / 100).toFixed(2).replace('.', ',')
}

export function exportPositions(items: Item[], order: OrderView) {
  const pending = order.invoice ? 'В подборе' : 'Ожидает подбора'
  const rows = [
    [
      '№',
      'В заявке',
      'Предложение поставщика',
      'Артикул',
      'Количество',
      'Ед.',
      'Цена, ₽',
      'Сумма, ₽',
      'Отгрузка',
    ],
    ...items.map((item) => [
      item.id,
      item.clientName,
      item.supplierName ?? (item.status === 'pending' ? pending : 'Нет в наличии'),
      item.supplierSku,
      item.quantity,
      item.unit,
      rubles(item.unitPriceKopecks),
      rubles(item.lineTotalKopecks),
      item.shippingEta,
    ]),
  ]

  const csv = rows
    .map((row) => row.map((field) => '"' + String(field ?? '').replaceAll('"', '""') + '"').join(';'))
    .join('\r\n')
  const file = new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' })
  const link = document.createElement('a')
  link.download = 'Заявка-' + order.number + '.csv'
  link.href = URL.createObjectURL(file)
  link.click()
  setTimeout(() => URL.revokeObjectURL(link.href), 1000)
}
