import { fork } from 'node:child_process'
import { once } from 'node:events'
import { expect, type Page, test } from '@playwright/test'

test.use({ channel: process.env.PLAYWRIGHT_CHANNEL ?? 'chromium' })

let server: ReturnType<typeof fork>
let origin: string

test.beforeAll(async () => {
  server = fork('apps/server/dist/tests/helpers/missing-page-server.js')
  const address: unknown = (await once(server, 'message'))[0]

  if (typeof address !== 'string') {
    throw new Error('Missing test server origin')
  }

  origin = address
})

test.afterAll(() => {
  server.kill()
})

async function signIn(page: Page) {
  await page
    .context()
    .addCookies([{ name: 'session', value: 'test-session', url: origin, httpOnly: true }])
  await page.route('**/api/auth/me', (route) =>
    route.fulfill({ json: { id: 'test', email: 'user@example.com' } }),
  )
}

test('market retries account reads and saves without changing guest settings', async ({
  page,
  context,
}) => {
  await page.goto(origin + '/login')
  await page.evaluate(() => {
    localStorage.setItem('trading-demo.guest.theme', 'system')
  })
  await signIn(page)
  const unavailable = { status: 503, json: { error: { code: 'SERVICE_UNAVAILABLE' } } }
  await page.route('**/api/preferences', (route) => route.fulfill(unavailable), { times: 1 })
  await page.goto(origin + '/market')
  const retry = page.locator('#retry-settings')
  const feedback = page.locator('#settings-error')
  const guestTheme = () => page.evaluate(() => localStorage.getItem('trading-demo.guest.theme'))
  await expect(feedback).toHaveAttribute('data-i18n', 'loadSettingsFailed')
  await page.locator('label:has(input[value="dark"])').click()
  expect(await guestTheme()).toBe('system')
  await retry.click()
  await expect(page.locator('html')).toHaveAttribute('lang', 'ru')
  await expect(page.locator('input[value="light"]')).toBeChecked()

  const patches: string[] = []
  await page.route('**/api/preferences', (route) => {
    patches.push(route.request().postData() ?? '')

    return route.fulfill(
      patches.length === 1 ? unavailable : { json: { theme: 'dark', language: 'ru' } },
    )
  })
  await page.locator('label:has(input[value="dark"])').click()
  await expect(feedback).toHaveAttribute('data-i18n', 'saveSettingsFailed')
  await retry.click()
  await expect(retry).toBeHidden()
  expect(patches).toEqual(['{"theme":"dark"}', '{"theme":"dark"}'])

  await context.clearCookies()
  await page.route('**/api/preferences', (route) =>
    route.fulfill({ status: 401, json: { error: { code: 'UNAUTHORIZED' } } }),
  )
  await page.locator('label:has(input[value="light"])').click()
  await expect(page).toHaveURL(origin + '/login')
  expect(await guestTheme()).toBe('system')
})

test('market redirects when a session expires before preferences load', async ({
  page,
  context,
}) => {
  await signIn(page)
  await page.route('**/api/preferences', async (route) => {
    await context.clearCookies()
    await route.fulfill({ status: 401, json: { error: { code: 'UNAUTHORIZED' } } })
  })
  await page.goto(origin + '/market')
  await expect(page).toHaveURL(origin + '/login')
})
