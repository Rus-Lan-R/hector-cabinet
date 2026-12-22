import { ArrowDown, Check, Download, Eye, FileClock, Info } from 'lucide-react'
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

export function InvoiceActions({ invoice }: { invoice: NonNullable<OrderView['invoice']> }) {
  const openLabel = 'Открыть счёт в новой вкладке'
  return (
    <div className="invoice-actions">
      <a className="btn primary" href={invoice.downloadUrl} download={invoice.filename}>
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
      <strong className="amount">{formatMoney(view.totalKopecks)}</strong>
      <p>
        За {view.matchedCount} позиций
        {view.pendingCount ? '. Сумма может измениться.' : ', без тройника DN160/110.'}
      </p>
      <InvoiceActions invoice={view.invoice} />
      <small>
        <Info size={14} />{' '}
        {view.pendingCount ? 'Учебный счёт, не для оплаты' : 'PDF с этапа подбора, не для оплаты'}
      </small>
    </section>
  )
}

type SummaryProps = {
  view: OrderView
  onPending: () => void
  onReview: () => void
}

export function Summary({ view, onPending, onReview }: SummaryProps) {
  const { stage } = view
  return (
    <div className="summary">
      <section className="card progress">
        <div className="status-copy" aria-live="polite">
          <h2>
            {stage === 'received' && 'Заявка принята'}
            {stage === 'matching' && (
              <>
                Подобрано{' '}
                <em>
                  {view.matchedCount} из {view.items.length}
                </em>{' '}
                позиций
              </>
            )}
            {stage === 'review' && 'Предложение готово'}
            {stage === 'approved' && 'Заявка согласована'}
          </h2>
          <p>{stageText[stage].message}</p>
          {stage === 'matching' && (
            <button className="text-link" onClick={onPending}>
              Что ещё подбирают? <ArrowDown size={16} />
            </button>
          )}
          {stage === 'review' && (
            <button className="text-link" onClick={onReview}>
              Согласовать {view.matchedCount} позиций <Check size={17} />
            </button>
          )}
        </div>
        <Progress stage={stage} />
      </section>
      <Invoice view={view} />
    </div>
  )
}
