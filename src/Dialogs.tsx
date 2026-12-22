import { useLayoutEffect, useRef, type ReactNode } from 'react'
import { ArrowUpRight, Check, FileText, X } from 'lucide-react'
import { stages, type OrderView, type Stage } from './order'
import { stageText } from './stages'
import { orderUrl } from './api'

export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string
  onClose: () => void
  children: ReactNode
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const element = dialog.current!
    element.showModal()
    return () => element.close()
  }, [])

  return (
    <dialog
      ref={dialog}
      aria-labelledby="dialog-title"
      onCancel={onClose}
      onClick={(event) => {
        if (event.target === event.currentTarget) onClose()
      }}
    >
      <div className="modal-body">
        <div className="modal-title">
          <h2 id="dialog-title">{title}</h2>
          <button className="icon-btn" onClick={onClose} aria-label="Закрыть">
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

export function StagePicker({
  order,
  onSelect,
  busy,
}: {
  order: OrderView
  onSelect: (value: Stage) => void
  busy: boolean
}) {
  const { number, stage } = order
  return (
    <>
      <p>
        Обновление страницы вернёт исходную заявку.{' '}
        <a
          className="text-link api-link"
          href={orderUrl(number, stage)}
          target="_blank"
          rel="noreferrer"
        >
          Открыть ответ API <ArrowUpRight size={15} />
        </a>
      </p>
      <div className="choices" aria-busy={busy}>
        {stages.map((value, index) => (
          <button
            key={value}
            disabled={busy}
            aria-pressed={stage === value}
            onClick={() => onSelect(value)}
          >
            <span className="choice-index">{index + 1}</span>
            <span>
              <strong>{stageText[value].step}</strong>
              {value === 'matching' && <small>Исходный</small>}
              <span>{stageText[value].description}</span>
            </span>
            {stage === value && <Check size={18} />}
          </button>
        ))}
      </div>
    </>
  )
}

export function Payer({ order }: { order: OrderView }) {
  const { payer } = order
  return (
    <>
      <p>Покупатель и плательщик по заявке №{order.number}</p>
      <dl className="details">
        <dt>Организация</dt>
        <dd>{payer.name}</dd>
        <dt>ИНН</dt>
        <dd>{payer.inn}</dd>
        <dt>КПП</dt>
        <dd>{payer.kpp}</dd>
        <dt>Адрес</dt>
        <dd>{payer.address}</dd>
        <dt>Эл. почта</dt>
        <dd>{payer.email}</dd>
      </dl>
      <p>{payer.note}</p>
    </>
  )
}

export function Documents({ order }: { order: OrderView }) {
  return (
    <>
      <p>Документы по заявке №{order.number}</p>
      {order.invoice ? (
        <>
          <div className="file-entry">
            <FileText size={26} />
            <div>
              <strong>Счёт № {order.invoice.number}</strong>
              <p>{order.invoice.note}</p>
            </div>
          </div>
          <p>В документе отражено состояние заявки на момент выставления счёта.</p>
        </>
      ) : (
        <div className="file-entry">Счёт появится после подбора товаров.</div>
      )}
    </>
  )
}
