import assert from 'node:assert/strict'
import { ESLint } from 'eslint'
import { fileURLToPath } from 'node:url'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'

const styles = new URL('../../src/styles/', import.meta.url)
const eslint = new ESLint()

async function lint(source: string, name = 'components.css') {
  const [result] = await eslint.lintText(source, { filePath: fileURLToPath(new URL(name, styles)) })
  assert.ok(result)

  return result.messages
}

await test('the login styles resolve shared variables in page load order', async () => {
  const global = await readFile(new URL('global.css', styles), 'utf8')
  const components = await readFile(new URL('components.css', styles), 'utf8')
  assert.deepEqual(await lint(global + '\n' + components, 'global.css'), [])
})

await test('CSS fixes separate sibling rules and keep media query indentation', async () => {
  const expected = [
    '.theme-switch { display: flex; }',
    '',
    '.theme-switch::after { content: ""; }',
    '',
    '@media (max-width: 740px) {',
    '  .brand { display: flex; }',
    '',
    '  .button { display: block; }',
    '}',
  ].join('\n')
  const input = expected.replaceAll('\n\n', '\n')
  const messages = await lint(input)
  assert.equal(messages.filter(({ ruleId }) => ruleId === 'project/css-block-spacing').length, 3)
  const [result] = await new ESLint({ fix: true }).lintText(input, {
    filePath: fileURLToPath(new URL('components.css', styles)),
  })
  assert.ok(result)
  assert.equal(result.output, expected)
  assert.deepEqual(result.messages, [])
})

await test('component styles require shared colors, spacing, radii and motion', async () => {
  for (const declaration of [
    'color: red',
    'background: #fff',
    'border: 1px solid rgb(0 0 0)',
    'padding: 0 1rem',
    'gap: 8px',
    'border-radius: 4px',
    'transition: opacity 150ms',
    'animation-timing-function: ease-out',
  ]) {
    const messages = await lint(`.card { ${declaration}; }`)
    assert.ok(
      messages.some(({ ruleId }) => ruleId === 'project/design-tokens'),
      declaration,
    )
  }

  assert.deepEqual(
    await lint('.card { margin: 0 auto; padding: var(--space-2); color: currentColor; }'),
    [],
  )
})
