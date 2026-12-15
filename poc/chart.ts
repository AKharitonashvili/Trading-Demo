import { CandlestickSeries, ColorType, createChart, type UTCTimestamp } from 'lightweight-charts'

import { history, next, update } from './candles.js'

function element(id: string) {
  const node = document.getElementById(id)
  if (!node) {
    throw new Error('Missing chart element ' + id)
  }
  return node
}

function button(id: string) {
  const node = element(id)
  if (!(node instanceof HTMLButtonElement)) {
    throw new Error('Expected button ' + id)
  }
  return node
}

function bar([time, open, high, low, close]: (typeof history)[number]) {
  return { time: time as UTCTimestamp, open, high, low, close }
}

const container = element('chart')
const updateButton = button('update')
const appendButton = button('append')
const resetButton = button('reset')
const price = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
const date = new Intl.DateTimeFormat('en-GB', {
  dateStyle: 'medium',
  timeStyle: 'short',
  timeZone: 'UTC',
})
const chart = createChart(container, {
  autoSize: true,
  timeScale: {
    timeVisible: true,
    secondsVisible: false,
    rightOffset: 3,
    lockVisibleTimeRangeOnResize: true,
  },
})
const series = chart.addSeries(CandlestickSeries, { borderVisible: false })

function color(name: string) {
  container.style.color = 'var(--' + name + ')'
  return getComputedStyle(container).color
}

function setTheme() {
  const grid = { color: color('grid') }
  chart.applyOptions({
    layout: {
      background: { type: ColorType.Solid, color: color('base') },
      textColor: color('muted'),
    },
    grid: { vertLines: grid, horzLines: grid },
    timeScale: { borderColor: grid.color },
    rightPriceScale: { borderColor: grid.color },
  })
  const upColor = color('up')
  const downColor = color('down')
  series.applyOptions({ upColor, downColor, wickUpColor: upColor, wickDownColor: downColor })
}

function showQuote(data: ReturnType<typeof bar>) {
  element('price').textContent = price.format(data.close)
  element('time').textContent = date.format(data.time * 1000) + ' UTC'
  const values = ['open', 'high', 'low', 'close'] as const
  element('values').replaceChildren(
    ...values.map((key) => {
      const label = document.createElement('span')
      label.textContent = key.charAt(0).toUpperCase() + key.slice(1) + ' ' + price.format(data[key])
      return label
    }),
  )
}

function refresh(step: 'history' | 'update' | 'append') {
  const bars = series.data()
  const latest = bars.at(-1)
  if (!latest || !('close' in latest)) {
    element('status').textContent = 'No candles available.'
    return
  }
  showQuote({ ...latest, time: latest.time as UTCTimestamp })
  element('count').textContent = String(bars.length) + ' candles'
  element('status').textContent = {
    history:
      'One hour of recorded trades. Update the final minute to see its closing price change.',
    update: 'Same minute, new closing price. The candle count stays the same.',
    append: 'A new minute starts with its first trade. One candle was added.',
  }[step]
  updateButton.disabled = step !== 'history'
  appendButton.disabled = step !== 'update'
  resetButton.disabled = step === 'history'
  chart.timeScale().fitContent()
}

function reset() {
  series.setData(history.map(bar))
  refresh('history')
}

updateButton.onclick = () => {
  series.update(bar(update))
  refresh('update')
  appendButton.focus({ preventScroll: true })
}
appendButton.onclick = () => {
  series.update(bar(next))
  refresh('append')
  resetButton.focus({ preventScroll: true })
}
resetButton.onclick = () => {
  reset()
  updateButton.focus({ preventScroll: true })
}

setTheme()
window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', setTheme)
reset()
