import { useState } from 'react'
import {
  ArrowDown,
  ArrowRight,
  ArrowUp,
  ArrowUpDown,
  Clock3,
  FileDown,
  Search,
  SearchX,
  X,
} from 'lucide-react'
import { filterItems, formatMoney, type Item, type Filter, type OrderView } from './order'
import { exportPositions } from './export'

const thumbnails: Record<number, string> = {
  1: 'pipe-long',
  2: 'pipe',
  3: 'elbow-45',
  4: 'elbow-87',
  5: 'tee',
  6: 'coupling',
  7: 'cap',
  8: 'pipe-wide',
  9: 'valve',
}

function Shipping({ eta }: { eta: string | null }) {
  if (!eta) return 'Уточняется'
  if (!eta.endsWith(' после оплаты')) return eta
  const time = eta.replace(' после оплаты', '').replace('рабочих', 'раб.').replace('-', '–')
  return (
    <>
      {time}
      <small>после оплаты</small>
    </>
  )
}

function Position({
  item,
  invoiceAvailable,
  visible,
}: {
  item: Item
  invoiceAvailable: boolean
  visible: boolean
}) {
  const matched = item.status === 'matched'
  return (
    <tr className={visible ? undefined : 'filtered-out'}>
      <td className="num">{item.id}</td>
      <td className="original">
        <div>
          {matched && (
            <img src={'./parts/' + thumbnails[item.id] + '.svg'} alt="" width={48} height={48} />
          )}
          <span>
            <small className="mobile-label">В заявке</small>
            {item.clientName}
          </span>
        </div>
      </td>
      <td className="offer">
        <ArrowRight size={16} aria-hidden="true" />
        {matched ? (
          <div>
            <small className="mobile-label">Предложение поставщика</small>
            {item.supplierName}
            <small>Арт. {item.supplierSku}</small>
          </div>
        ) : (
          <div>
            {item.status === 'pending' ? (
              <span className="waiting">
                <Clock3 size={15} />
                {invoiceAvailable ? 'В подборе' : 'Ожидает подбора'}
              </span>
            ) : (
              <strong>Нет в наличии</strong>
            )}
            {invoiceAvailable && <small>Не входит в сумму счёта</small>}
          </div>
        )}
      </td>
      <td className="qty">
        <small className="mobile-label">Кол-во</small>
        {item.quantity} {item.unit}
      </td>
      {matched ? (
        <>
          <td className="price">
            <small className="mobile-label">Цена за ед.</small>
            {formatMoney(item.unitPriceKopecks)}
          </td>
          <td className="cost">
            <small className="mobile-label">Сумма</small>
            {formatMoney(item.lineTotalKopecks)}
          </td>
          <td className="shipping">
            <small className="mobile-label">Отгрузка</small>
            <Shipping eta={item.shippingEta} />
          </td>
        </>
      ) : (
        <td className="no-price" colSpan={3}>
          {item.status === 'pending' ? 'Цена и срок появятся после подбора' : 'Поставщик не найден'}
        </td>
      )}
    </tr>
  )
}

type Sort = 'ascending' | 'descending' | 'none'

function sortByCost(items: Item[], direction: Sort) {
  if (direction === 'none') return items
  return [...items].sort((a, b) => {
    if (a.lineTotalKopecks === null) return b.lineTotalKopecks === null ? 0 : 1
    if (b.lineTotalKopecks === null) return -1
    return (a.lineTotalKopecks - b.lineTotalKopecks) * (direction === 'ascending' ? 1 : -1)
  })
}

type PositionsProps = {
  view: OrderView
  query: string
  filter: Filter
  onQuery: (value: string) => void
  onFilter: (value: Filter) => void
}

export function Positions({ view, query, filter, onFilter, onQuery }: PositionsProps) {
  const [sort, setSort] = useState<Sort>('none')
  const filters: [Filter, string, number][] = [
    ['all', 'Все', view.items.length],
    ['matched', 'Подобраны', view.matchedCount],
    ['pending', view.invoice ? 'В подборе' : 'Ожидают', view.pendingCount],
    ['unavailable', 'Недоступны', view.unavailableCount],
  ]
  const rows = sortByCost(view.items, sort)
  const results = filterItems(rows, filter, query)
  const visibleRows = new Set(results)
  const SortIcon = sort === 'ascending' ? ArrowUp : sort === 'descending' ? ArrowDown : ArrowUpDown
  const downloadLabel = 'Скачать видимые позиции в CSV'
  return (
    <section className="card positions" id="positions" tabIndex={-1} aria-labelledby="positions-heading">
      <div className="toolbar">
        <h2 id="positions-heading">Состав заявки</h2>
        <div className="filters" role="group" aria-label="Статус позиции">
          {filters.map(
            ([id, name, count]) =>
              count > 0 && (
                <button key={id} aria-pressed={filter === id} onClick={() => onFilter(id)}>
                  {name} <span>{count}</span>
                </button>
              ),
          )}
        </div>
        <div className="search">
          <Search size={17} />
          <input
            aria-label="Поиск по названию или артикулу"
            placeholder="Поиск по товарам"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Escape') onQuery('')
            }}
          />
          {query && (
            <button className="icon-btn" onClick={() => onQuery('')} aria-label="Очистить поиск">
              <X size={16} />
            </button>
          )}
        </div>
        <button
          className="btn square export"
          title={downloadLabel}
          aria-label={downloadLabel}
          onClick={() => exportPositions(results, view)}
          disabled={!results.length}
        >
          <FileDown size={18} />
        </button>
      </div>
      <span className="sr-only" role="status">
        Показано позиций: {results.length}
      </span>
      <table aria-label="Товары по заявке">
        <thead>
          <tr>
            <th className="num" scope="col">
              №
            </th>
            <th className="original" scope="col">
              Ваша заявка
            </th>
            <th className="offer" scope="col">
              Предложение<span> поставщика</span>
            </th>
            <th className="qty" scope="col">
              Кол-во
            </th>
            <th className="price" scope="col">
              Цена<span> за ед.</span>
            </th>
            <th className="cost" scope="col" aria-sort={sort}>
              <button
                onClick={() =>
                  setSort(sort === 'none' ? 'ascending' : sort === 'ascending' ? 'descending' : 'none')
                }
              >
                Сумма <SortIcon size={14} />
              </button>
            </th>
            <th className="shipping" scope="col">
              Отгрузка
            </th>
          </tr>
        </thead>
        <tbody>
          {rows.map((item) => (
            <Position
              key={item.id}
              item={item}
              invoiceAvailable={view.invoice !== null}
              visible={visibleRows.has(item)}
            />
          ))}
        </tbody>
      </table>
      {!results.length && (
        <div className="empty">
          <SearchX />
          <h3>Ничего не найдено</h3>
          <p>Проверьте название или артикул товара.</p>
          <button
            className="text-link"
            onClick={() => {
              onQuery('')
              onFilter('all')
            }}
          >
            Сбросить поиск и фильтры
          </button>
        </div>
      )}
      {view.totalKopecks !== null && (
        <div className="bottom-total">
          <span>Итого за {view.matchedCount} подобранных позиций</span>
          <strong>{formatMoney(view.totalKopecks)}</strong>
        </div>
      )}
    </section>
  )
}
