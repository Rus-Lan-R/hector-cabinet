import assert from 'node:assert/strict'
import { once } from 'node:events'
import { createServer } from 'node:http'
import { after, before, test } from 'node:test'
import next from 'next'
import { chromium } from 'playwright'

const host = '127.0.0.1'
const server = createServer()
const orderPath = '/api/orders/853933'
let app
let url

before(async () => {
  if (process.env.HECTOR_TEST_PORT) {
    url = 'http://' + host + ':' + Number(process.env.HECTOR_TEST_PORT)
    return
  }
  await once(server.listen(0, host), 'listening')
  const { port } = server.address()
  url = 'http://' + host + ':' + port
  app = next({ dev: false, hostname: host, port })
  await app.prepare()
  server.on('request', app.getRequestHandler())
})

after(async () => {
  if (server.listening) await new Promise((resolve) => server.close(resolve))
  await app?.close()
})

async function getOrder(query = '') {
  const response = await fetch(url + orderPath + query)
  assert.equal(response.status, 200)
  return response.json()
}

test('API возвращает только предложения выбранного этапа и проверяет параметры', async () => {
  const order = await getOrder()
  assert.equal(order.number, '853933')
  assert.equal(order.stage, 'matching')
  assert.equal(order.items.length, 10)
  assert.equal(order.matchedCount, 9)
  assert.equal(order.totalKopecks, 13_178_600)
  assert.equal(order.items[9].unitPriceKopecks, null)

  const received = await getOrder('?stage=received')
  assert.equal(received.stage, 'received')
  assert.equal(received.invoice, null)
  assert.equal((await fetch(url + orderPath + '/invoice?stage=received')).status, 404)
  assert.equal(received.totalKopecks, null)
  assert.ok(received.items.every((item) => item.supplierName === null && item.unitPriceKopecks === null))
  assert.equal((await fetch(url + orderPath + '?stage=unknown')).status, 400)
  assert.equal((await fetch(url + '/api/orders/999999')).status, 404)
})

test('Просмотр и скачивание через API отдают один и тот же PDF', async () => {
  const { invoice } = await getOrder()
  const link = new URL(invoice.url, url)
  assert.equal(link.origin, url)
  assert.equal(invoice.filename, 'invoice-demo.pdf')
  const preview = await fetch(link)
  assert.equal(preview.status, 200)
  assert.match(preview.headers.get('content-type'), /^application\/pdf/)
  assert.match(preview.headers.get('content-disposition'), /^inline/)
  const pdf = await preview.bytes()
  assert.equal(new TextDecoder().decode(pdf.slice(0, 5)), '%PDF-')

  link.searchParams.set('download', '1')
  const download = await fetch(link)
  assert.equal(download.status, 200)
  assert.match(download.headers.get('content-disposition'), /^attachment.*invoice-demo\.pdf/)
  assert.deepEqual(await download.bytes(), pdf)
})

test('API отклоняет устаревшую версию и согласует актуальную без изменения оплаты', async () => {
  const approve = (revision) =>
    fetch(url + orderPath + '/approve', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ revision }),
    })
  const missing = await fetch(url + orderPath + '/approve', { method: 'POST', body: '{}' })
  assert.equal(missing.status, 400)
  const matching = await getOrder()
  assert.equal(typeof matching.revision, 'string')
  assert.equal((await approve(matching.revision)).status, 409)
  const review = await getOrder('?stage=review')
  assert.equal(review.stage, 'review')
  assert.equal(typeof review.revision, 'string')
  const response = await approve(review.revision)
  assert.equal(response.status, 200)
  const approved = await response.json()
  assert.equal(approved.stage, 'approved')
  assert.equal(approved.paymentStatus, 'unpaid')
  assert.equal(approved.totalKopecks, review.totalKopecks)
})

test('После ошибки загрузки кнопка «Повторить» запрашивает заявку заново', async (t) => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.route(
    (link) => link.pathname === orderPath,
    (route) => route.fulfill({ status: 503, json: { error: 'unavailable' } }),
    { times: 1 },
  )
  await page.goto(url)
  await Promise.all([
    page.waitForResponse((response) => new URL(response.url()).pathname === orderPath && response.ok()),
    page.getByRole('button', { name: 'Повторить' }).click(),
  ])
  await page.locator('.heading .badge.matching').waitFor()
  assert.equal(await page.locator('tbody tr:visible').count(), 10)
})

test('Поиск и переход к позиции без цены не меняют итог заявки', async (t) => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  await page.goto(url)
  const pending = (await getOrder()).items.find((item) => item.status === 'pending')
  const exception = page.locator('.progress .exception')
  const rows = page.locator('tbody tr:visible')
  const total = page.locator('.bottom-total')
  const subtotal = page.locator('.filtered-summary')

  const label = (await exception.innerText()).replace(/\s+/g, ' ')
  assert.ok(label.includes(pending.clientName))
  assert.ok(label.includes(pending.quantity + ' ' + pending.unit))
  await exception.click()
  assert.equal(await rows.count(), 1)
  assert.ok((await rows.innerText()).includes(pending.clientName))
  assert.doesNotMatch(await rows.innerText(), /₽/)
  assert.match(await total.innerText(), /131\s786\s₽/)

  await page.locator('.filters').getByRole('button', { name: /^Все/ }).click()
  assert.equal(await rows.count(), 10)
  await page.getByRole('textbox').fill('НПВХ')
  assert.equal(await rows.count(), 2)
  assert.match(await subtotal.innerText(), /45\s264\s₽/)
  assert.match(await total.innerText(), /131\s786\s₽/)
  await page.getByRole('button', { name: 'Очистить поиск' }).click()
  assert.equal(await subtotal.isVisible(), false)
  assert.equal(await rows.count(), 10)
})

test('Обе кнопки согласования открывают один диалог, скачивание счёта вторично', async (t) => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  await page.goto(url)
  await page.locator('.demo').click()
  await page.getByRole('dialog').getByRole('button', { name: /Согласование/ }).click()
  await page.locator('.heading .badge.review').waitFor()
  assert.ok(await page.locator('.invoice a[download]:not(.primary)').isVisible())

  const dialog = page.getByRole('dialog')
  await page.locator('.progress button.primary', { hasText: 'Согласовать 9 позиций' }).click()
  const proposal = await dialog.innerText()
  await dialog.getByRole('button', { name: 'Отмена' }).click()
  await page.locator('.bottom-total').getByRole('button', { name: 'К согласованию' }).click()
  assert.equal(await dialog.innerText(), proposal)
  await dialog.getByRole('button', { name: 'Согласовать', exact: true }).click()
  await page.locator('.heading .badge.approved').waitFor()
})

// A label can wrap even when the entire header fits inside the viewport.
function layoutIssues() {
  const issues = []
  const header = document.querySelector('.topbar').getBoundingClientRect()
  for (const label of document.querySelectorAll(
    'nav button span, .account .long, .invoice-heading h2, .toolbar h2',
  )) {
    const bounds = label.getBoundingClientRect()
    if (bounds.height > parseFloat(getComputedStyle(label).lineHeight) + 1) {
      issues.push('Перенос: ' + label.textContent)
    }
    if (label.closest('nav') && bounds.height && header.bottom - bounds.bottom < 8) {
      issues.push('Подпись слишком близко к линии активного раздела')
    }
  }
  for (const group of document.querySelectorAll(
    '.topbar .wrap, .toolbar, .positions, .steps, .invoice, .invoice-actions, .heading, .exception, .bottom-total, td, th',
  )) {
    if (group.scrollWidth > group.clientWidth + 1) issues.push('Переполнение: ' + group.className)
  }
  for (const selector of ['.steps li span span', '.heading .badge, .tools', '.topbar .wrap > *']) {
    let previous
    for (const item of document.querySelectorAll(selector)) {
      const rect = item.getBoundingClientRect()
      if (!rect.width) continue
      if (previous && previous.bottom > rect.top && previous.right + 5 > rect.left) {
        issues.push('Недостаточно места перед ' + item.innerText)
      }
      previous = rect
    }
  }
  if (document.documentElement.scrollWidth > innerWidth) issues.push('Горизонтальная прокрутка')
  const search = document.querySelector('.search input')
  if (search.clientWidth) {
    const preview = document.createElement('span')
    preview.style.cssText = 'position:absolute;white-space:nowrap;visibility:hidden'
    preview.style.font = getComputedStyle(search, '::placeholder').font
    preview.textContent = search.placeholder
    document.body.append(preview)
    if (preview.offsetWidth > search.clientWidth) issues.push('Обрезана подсказка поиска')
    preview.remove()
  }
  if (
    document.querySelectorAll('nav button').length !== 2 ||
    [...document.querySelectorAll('nav button')].some((button) => !button.offsetWidth)
  ) {
    issues.push('Раздел меню недоступен')
  }
  return issues
}

for (const minFont of [0, 17]) {
  test(minFont ? 'Вёрстка с увеличенным шрифтом' : 'Вёрстка на границах медиазапросов', async (t) => {
    const browser = await chromium.launch({
      args: minFont ? ['--blink-settings=minimumFontSize=17,minimumLogicalFontSize=17'] : [],
    })
    t.after(() => browser.close())
    const page = await browser.newPage({ reducedMotion: 'reduce' })
    await page.goto(url)
    await page.locator('.heading .badge.matching').waitFor()
    await page.evaluate(() => document.fonts.ready)
    const issues = []
    const widths = [
      320, 365, 366, 390, 410, 411, 510, 511, 570, 571, 630, 631, 690, 691, 760, 761, 820, 821, 880, 881,
      920, 921, 975, 976, 990, 1024, 1040, 1041, 1100, 1101, 1280, 1440, 1920,
    ]
    for (const [index, stage] of ['received', 'matching', 'review', 'approved'].entries()) {
      await page.locator('.demo').click()
      await page.locator('dialog .choices button').nth(index).click()
      await page.locator('.heading .badge.' + stage).waitFor()
      await page.locator('dialog').waitFor({ state: 'hidden' })
      for (const width of widths) {
        await page.setViewportSize({ width, height: 800 })
        for (const issue of await page.evaluate(layoutIssues))
          issues.push('Этап ' + stage + ', ' + width + 'px — ' + issue)
      }
    }
    assert.deepEqual(issues, [])
  })
}

test('На маленьком телефоне доступны разделы, поиск, все этапы и согласование', async (t) => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({
    viewport: { width: 320, height: 568 },
    hasTouch: true,
    reducedMotion: 'reduce',
  })
  await page.goto(url)
  await page.locator('.heading .badge.matching').waitFor()
  const tap = (name) => page.getByRole('button', { name, exact: true }).tap({ timeout: 3000 })
  const dialog = page.getByRole('dialog')
  for (const section of ['Мои заявки', 'Документы']) {
    await tap(section)
    assert.equal(await dialog.locator('h2').innerText(), section)
    await tap('Закрыть')
  }
  await tap('Поиск по товарам')
  const input = page.getByRole('textbox')
  assert.ok(await input.evaluate((element) => element === document.activeElement))
  await input.fill('Тройник')
  assert.equal(await page.locator('tbody tr:visible').count(), 2)
  assert.match(await page.locator('.filtered-summary').innerText(), /5\s880\s₽/)
  await tap('Очистить поиск')
  assert.equal(await page.locator('tbody tr:visible').count(), 10)
  assert.equal(await input.isVisible(), false)
  await tap('Демо-режим')
  assert.ok(await dialog.evaluate((el) => el.scrollHeight <= el.clientHeight + 1))
  assert.equal(await dialog.locator('.api-link').getAttribute('href'), orderPath + '?stage=matching')
  await dialog.getByRole('button', { name: /Согласование/ }).tap()
  await page.locator('.heading .badge.review').waitFor()
  await tap('Согласовать 9 позиций')
  await tap('Согласовать')
  await page.locator('.heading .badge.approved').waitFor()
  assert.equal(await page.locator('.heading .badge').innerText(), 'Согласована')
  assert.equal(await page.locator('.invoice .badge').innerText(), 'Не оплачен')
})

test('React предлагает проверить обновлённые цены после конфликта версий', async (t) => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ reducedMotion: 'reduce' })
  page.setDefaultTimeout(5000)
  await page.goto(url)
  await page.locator('.demo').click()
  await page.getByRole('button', { name: /Согласование/ }).click()
  await page.getByRole('button', { name: 'Согласовать 9 позиций' }).click()
  await page.route(
    '**/approve',
    (route) => route.fulfill({ status: 409, json: { error: 'proposal_changed' } }),
    { times: 1 },
  )
  await page.getByRole('button', { name: 'Согласовать', exact: true }).click()
  await page.getByRole('alert').filter({ hasText: 'Предложение изменилось' }).waitFor()
  assert.equal(await page.locator('.heading .badge').innerText(), 'На согласовании')
  await page.getByRole('button', { name: 'Обновить' }).click()
  await page.locator('dialog').waitFor({ state: 'hidden' })
  assert.equal(await page.locator('.heading .badge').innerText(), 'На согласовании')
})
