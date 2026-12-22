import { ArrowDown, Check, Clock3, Download, Eye, FileClock, Info, PackageX } from 'lucide-react'
import { formatMoney, stages, type Stage, type OrderView } from './order'
import { stageText } from './stages'

const shortSteps = {
  received: 'Приём',
  matching: 'Подбор',
  review: 'Проверка',
  approved: 'Готово',
}

function Progress({ stage }: { stage: Stage }) {
  const current = stages.indexOf(stage)
  return (
    <ol className="steps" aria-label="Обработка заявки">
      {stages.map((id, index) => {
        const done = index < current || stage === 'approved'
        return (
          <li
            key={id}
            className={done ? 'done' : ''}
            aria-current={index === current ? 'step' : undefined}
          >
            <span className="marker" aria-hidden="true">
              {done && <Check size={14} strokeWidth={3} />}
            </span>
            <span>
              <span className="full-step">{stageText[id].step}</span>
              <span className="short-step">{shortSteps[id]}</span>
            </span>
          </li>
        )
      })}
    </ol>
  )
}

export function InvoiceActions({
  invoice,
  primary = true,
}: {
  invoice: NonNullable<OrderView['invoice']>
  primary?: boolean
}) {
  const openLabel = 'Открыть счёт в новой вкладке'
  return (
    <div className="invoice-actions">
      <a
        className={primary ? 'btn download primary' : 'btn download'}
        href={invoice.downloadUrl}
        download={invoice.filename}
      >
        <Download size={18} /> Скачать счёт <span>PDF</span>
      </a>
      <a
        className="btn square"
        href={invoice.url}
        target="_blank"
        rel="noreferrer"
        aria-label={openLabel}
        title={openLabel}
      >
        <Eye size={19} />
      </a>
    </div>
  )
}

export function Invoice({ view }: { view: OrderView }) {
  if (!view.invoice || view.totalKopecks === null) {
    return (
      <section className="card invoice no-bill">
        <FileClock size={30} />
        <h2>Счёт ещё не выставлен</h2>
        <p>Как только появятся предложения поставщиков, здесь будут сумма и ссылка на PDF.</p>
      </section>
    )
  }

  return (
    <section className="card invoice" aria-label="Счёт и оплата">
      <div className="invoice-heading">
        <h2>Счёт № {view.invoice.number}</h2>
        <span className="badge amber">{view.paymentStatus === 'unpaid' ? 'Не оплачен' : 'Оплачен'}</span>
      </div>
      <div className="invoice-total">
        <strong className="amount">{formatMoney(view.totalKopecks)}</strong>
        <p>
          За {view.matchedCount} позиций
          {view.pendingCount > 0 ? '. Сумма может измениться.' : ' из ' + view.items.length}
        </p>
      </div>
      <InvoiceActions invoice={view.invoice} primary={view.stage !== 'review'} />
      <small>
        <Info size={14} />{' '}
        {view.pendingCount ? 'Учебный счёт, не для оплаты' : 'PDF с этапа подбора, не для оплаты'}
      </small>
    </section>
  )
}

type SummaryProps = {
  view: OrderView
  onShowItems: (filter: 'pending' | 'unavailable') => void
  onReview: () => void
}

function Exception({ view, onShowItems }: Pick<SummaryProps, 'view' | 'onShowItems'>) {
  const status = view.pendingCount ? 'pending' : 'unavailable'
  const items = view.items.filter((item) => item.status === status)
  if (view.stage === 'received' || !items.length) return null
  const [item] = items
  return (
    <button className="exception" onClick={() => onShowItems(status)} aria-controls="positions">
      <span className="exception-kind">
        {status === 'pending' ? <Clock3 size={16} /> : <PackageX size={16} />}
        {status === 'pending' ? 'В подборе' : 'Нет в наличии'}
      </span>
      <span className="exception-product">
        {items.length === 1 ? (
          <>
            {item.clientName} <span>· {item.quantity} {item.unit}</span>
          </>
        ) : (
          <>Показать позиции ({items.length})</>
        )}
      </span>
      <ArrowDown size={16} />
    </button>
  )
}

export function Summary({ view, onShowItems, onReview }: SummaryProps) {
  const { stage } = view
  return (
    <div className="summary">
      <section className="card progress">
        <div className="status-copy" aria-live="polite">
          <h2>
            {stage === 'received' && <>Проверяем {view.items.length} позиций</>}
            {stage === 'matching' && (
              <>
                Подобрано{' '}
                <em>
                  {view.matchedCount} из {view.items.length}
                </em>{' '}
                позиций
              </>
            )}
            {stage === 'review' && 'Проверьте цены и сроки'}
            {stage === 'approved' && <>Согласовано {view.matchedCount} позиций</>}
          </h2>
          {stageText[stage].message && <p>{stageText[stage].message}</p>}
          <Exception view={view} onShowItems={onShowItems} />
          {stage === 'review' && (
            <button className="btn primary approve" onClick={onReview}>
              <Check size={18} /> Согласовать {view.matchedCount} позиций
            </button>
          )}
        </div>
        <Progress stage={stage} />
      </section>
      <Invoice view={view} />
    </div>
  )
}
