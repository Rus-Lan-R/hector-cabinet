'use client'

import { useCallback, useEffect, useRef, useState } from 'react'
import {
  Building2,
  Check,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  Copy,
  Folder,
  Printer,
  SlidersHorizontal,
} from 'lucide-react'
import { formatMoney, type Stage, type Filter, type OrderView } from './order'
import { approveOrder, loadOrder, ProposalChanged } from './api'
import { stageText } from './stages'
import { InvoiceActions, Summary } from './Summary'
import { Dialog, Documents, Payer, StagePicker } from './Dialogs'
import { Positions } from './Positions'

const titles = {
  payer: 'Реквизиты',
  demo: 'Демо-режим',
  documents: 'Документы',
  requests: 'Мои заявки',
  review: 'Согласовать предложение?',
}
type Panel = keyof typeof titles

function Header({ open, payerName }: { open: (panel: Panel) => void; payerName: string }) {
  return (
    <header className="topbar">
      <div className="wrap">
        <a className="brand" href="/" aria-label="Гектор">
          <img src="/mark.svg" width={32} height={36} alt="" />
          <span>Гектор</span>
        </a>
        <nav aria-label="Кабинет покупателя">
          <button aria-label="Мои заявки" onClick={() => open('requests')} aria-current="page">
            <ClipboardList />
            <span>Мои заявки</span>
          </button>
          <button aria-label="Документы" onClick={() => open('documents')}>
            <Folder />
            <span>Документы</span>
          </button>
        </nav>
        <button
          className="btn demo"
          aria-label="Демо-режим"
          aria-haspopup="dialog"
          onClick={() => open('demo')}
        >
          <SlidersHorizontal size={16} />
          <span>
            Демо<span className="long">-режим</span>
          </span>
          <ChevronDown size={15} />
        </button>
        <button className="account" onClick={() => open('payer')}>
          <span className="avatar">УП</span> <span className="long">{payerName}</span>
          <span className="sr-only">Реквизиты плательщика</span>
          <ChevronDown size={16} />
        </button>
      </div>
    </header>
  )
}

function CopyNumber({ number }: { number: string }) {
  const [feedback, setFeedback] = useState('')
  async function copy() {
    try {
      await navigator.clipboard.writeText(number)
      setFeedback('Номер скопирован')
    } catch {
      setFeedback('Выделите номер и скопируйте вручную')
    }
    setTimeout(() => setFeedback(''), 2200)
  }
  return (
    <button
      className="icon-btn copy"
      title="Скопировать номер заявки"
      aria-label="Скопировать номер заявки"
      onClick={copy}
    >
      {feedback === 'Номер скопирован' ? <Check /> : <Copy />}
      <span role="status">{feedback}</span>
    </button>
  )
}

export function App({ number }: { number: string }) {
  const [view, setView] = useState<OrderView | null>(null)
  const [panel, setPanel] = useState<Panel | null>(null)
  const [filter, setFilter] = useState<Filter>('all')
  const [query, setQuery] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<'failed' | 'stale' | null>(null)
  const active = useRef<AbortController | null>(null)

  const request = useCallback(async (fetchView: (signal: AbortSignal) => Promise<OrderView>) => {
    active.current?.abort()
    const controller = new AbortController()
    active.current = controller
    setBusy(true)
    setError(null)
    try {
      const data = await fetchView(controller.signal)
      if (controller.signal.aborted) return
      setView(data)
      setPanel(null)
      setFilter('all')
      setQuery('')
      return data
    } catch (reason) {
      if (!controller.signal.aborted) setError(reason instanceof ProposalChanged ? 'stale' : 'failed')
    } finally {
      if (!controller.signal.aborted) setBusy(false)
    }
  }, [])

  const load = useCallback(
    (stage?: Stage) => request((signal) => loadOrder(number, signal, stage)),
    [number, request],
  )
  useEffect(() => {
    load()
    return () => active.current?.abort()
  }, [load])

  if (!view) {
    return (
      <main className="load-order">
        <img src="/mark.svg" width={36} height={40} alt="Гектор" />
        {error ? (
          <>
            <h1 role="alert">Не удалось загрузить заявку</h1>
            <button className="btn primary" onClick={() => load()}>
              Повторить
            </button>
          </>
        ) : (
          <p role="status">Загружаем заявку №{number}…</p>
        )}
      </main>
    )
  }
  const { stage } = view

  function close() {
    active.current?.abort()
    setBusy(false)
    setError(null)
    setPanel(null)
  }

  async function approve(proposal: OrderView) {
    if (error === 'stale') return load('review')
    const result = await request((signal) => approveOrder(proposal, signal))
    if (result) requestAnimationFrame(() => document.querySelector('h1')?.focus())
  }

  function showItems(status: 'pending' | 'unavailable') {
    setFilter(status)
    setQuery('')
    requestAnimationFrame(() => {
      const positions = document.getElementById('positions')
      positions?.focus({ preventScroll: true })
      positions?.scrollIntoView({ block: 'start' })
    })
  }

  return (
    <>
      <Header open={setPanel} payerName={view.payer.name} />
      <main className="wrap">
        <div className="heading">
          <div className="title">
            <h1 tabIndex={-1}>Заявка №{view.number}</h1>
            <CopyNumber number={view.number} />
          </div>
          <span className={'badge ' + stage}>{stageText[stage].badge}</span>
          <div className="tools">
            <button className="btn" onClick={() => setPanel('payer')}>
              <Building2 size={17} />
              Реквизиты
            </button>
            <button className="btn" onClick={() => window.print()} aria-label="Печать" title="Печать">
              <Printer size={17} />
              <span>Печать</span>
            </button>
          </div>
        </div>
        <Summary view={view} onShowItems={showItems} onReview={() => setPanel('review')} />
        <div className="print-payer">
          <Payer order={view} />
        </div>
        <Positions
          key={stage}
          view={view}
          filter={filter}
          onFilter={setFilter}
          query={query}
          onQuery={setQuery}
          onReview={() => setPanel('review')}
        />
      </main>
      <footer className="wrap">
        <span>Гектор · Кабинет покупателя</span>
        <span>Учебные данные</span>
      </footer>
      {panel && (
        <Dialog title={titles[panel]} onClose={close}>
          {panel === 'demo' && <StagePicker order={view} onSelect={load} busy={busy} />}
          {panel === 'payer' && <Payer order={view} />}
          {panel === 'documents' && (
            <>
              <Documents order={view} />
              {view.invoice && <InvoiceActions invoice={view.invoice} />}
            </>
          )}
          {panel === 'requests' && (
            <div className="choices">
              <button onClick={close}>
                <ClipboardList />
                <span>
                  <strong>Заявка №{view.number}</strong>
                  <span>
                    {stageText[stage].badge} · {view.items.length} позиций
                  </span>
                </span>
                <ChevronRight size={18} />
              </button>
            </div>
          )}
          {panel === 'review' && view.totalKopecks !== null && (
            <>
              <p>
                Вы подтверждаете {view.matchedCount} позиций на {formatMoney(view.totalKopecks)}. Тройник
                DN160/110 45° в предложение не входит.
              </p>
              <p className="demo-note">
                Демо-режим. Согласование действует до обновления страницы. Оплата не требуется.
              </p>
              <div className="confirm">
                <button className="btn" onClick={close}>
                  Отмена
                </button>
                <button className="btn primary" disabled={busy} onClick={() => approve(view)}>
                  {busy ? 'Отправляем…' : error === 'stale' ? 'Обновить' : 'Согласовать'}
                </button>
              </div>
            </>
          )}
          {error && (
            <p className="request-error" role="alert">
              {error === 'stale'
                ? 'Предложение изменилось. Обновите данные и проверьте цены перед согласованием.'
                : 'Не удалось обновить заявку. Попробуйте ещё раз.'}
            </p>
          )}
        </Dialog>
      )}
    </>
  )
}
