import assert from 'node:assert/strict'
import { ESLint } from 'eslint'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'

const eslint = new ESLint({ fix: true })

async function checkSpacing(path: string, expected: string) {
  const filePath = fileURLToPath(new URL(path, import.meta.url))
  const input = expected.replaceAll('\n\n', '\n').replaceAll('\r\n\r\n', '\r\n')
  const [fixed] = await eslint.lintText(input, { filePath })
  assert.ok(fixed)
  assert.deepEqual(fixed.messages, [])
  assert.equal(fixed.output, expected)
  const [clean] = await eslint.lintText(expected, { filePath })
  assert.ok(clean)
  assert.deepEqual(clean.messages, [])
  assert.equal(clean.output, undefined)
}

await test('spacing separates local and exported types without splitting their fields', async () => {
  await checkSpacing(
    '../../../../../shared/contracts/src/models/market.model.d.ts',
    [
      'export type SymbolName = string',
      '',
      'interface Quote {',
      '  symbol: SymbolName',
      '  price: number',
      '}',
      '',
      'export type Prices = Quote[]',
    ].join('\n'),
  )
})

await test('spacing preserves grouped variables, comments, guard clauses and CRLF', async () => {
  await checkSpacing(
    '../../../tests/unit/statement-spacing.test.ts',
    [
      'export function price(value: number) {',
      '  const amount = value * 2',
      '  const fee = 1 // fixed fee',
      '',
      '  // Check the amount',
      '  if (amount < fee) {',
      '    return 0',
      '  }',
      '',
      '  if (amount === fee) {',
      '    return fee',
      '  }',
      '',
      '  const result = amount - fee',
      '',
      '  return result',
      '}',
    ].join('\r\n'),
  )
})
