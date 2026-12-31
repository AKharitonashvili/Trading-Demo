import { fork } from 'node:child_process'
import { once } from 'node:events'
import { expect, test } from '@playwright/test'

test.use({ channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chromium' })

test('missing pages only request preferences for an active account', async ({ page, context }) => {
  const server = fork('apps/server/dist/tests/helpers/missing-page-server.js')

  try {
    const origin: unknown = (await once(server, 'message'))[0]

    if (typeof origin !== 'string') {
      throw new Error('Missing test server origin')
    }

    await page.addInitScript(() => {
      localStorage.setItem('trading-demo.guest.language', 'ka')
      localStorage.setItem('trading-demo.guest.theme', 'dark')
    })
    const requests: string[] = []
    page.on('request', (request) => {
      const path = new URL(request.url()).pathname

      if (path.startsWith('/api/')) {
        requests.push(path)
      }
    })

    for (const path of ['/404', '/missing-page']) {
      const response = await page.goto(origin + path)
      expect(response?.status()).toBe(404)
      await expect(page.locator('html')).toHaveAttribute('lang', 'ka')
      await expect(page.locator('input[value="dark"]')).toBeChecked()
      await page.locator('label:has(input[value="light"])').click()
      expect(await page.evaluate(() => localStorage.getItem('trading-demo.guest.theme'))).toBe(
        'light',
      )
      expect(requests).toEqual([])
    }

    await context.addCookies([
      { name: 'session', value: 'test-session', url: origin, httpOnly: true },
    ])
    const response = await page.goto(origin + '/missing-page')
    expect(response?.status()).toBe(404)
    await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
    await expect(page.locator('input[value="light"]')).toBeChecked()
    expect(requests).toEqual(['/api/preferences'])
    expect(await page.evaluate(() => localStorage.getItem('trading-demo.guest.theme'))).toBe('dark')

    await page.route('**/api/preferences', (route) =>
      route.fulfill({ status: 401, json: { error: { code: 'UNAUTHORIZED' } } }),
    )
    await page.goto(origin + '/404')
    await expect(page.locator('html')).toHaveAttribute('lang', 'ka')
    expect(requests).toEqual(['/api/preferences', '/api/preferences'])
  } finally {
    server.kill()
  }
})
