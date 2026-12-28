import assert from 'node:assert/strict'
import { ESLint } from 'eslint'
import { fileURLToPath } from 'node:url'
import { test } from 'node:test'
import { tmpdir } from 'node:os'
import { dirname, join } from 'node:path'
import { mkdir, mkdtemp, rm, writeFile } from 'node:fs/promises'

await test('server architecture rules enforce roles and ignore type-only cycles', async (context) => {
  const cwd = await mkdtemp(join(tmpdir(), 'trading-demo-lint-'))
  context.after(() => rm(cwd, { recursive: true, force: true }))
  const root = join(cwd, 'apps/server')
  const fixtures = {
    'src/app.ts': 'export {}',
    'src/server.ts': "import './app.js'",
    'src/middleware/body.ts': 'export {}',
    'src/modules/auth/session.model.ts': 'export type Session = string',
    'src/middleware/body.middleware.ts': 'interface Payload {}',
    'src/modules/auth/controllers/login.controller.ts': "import 'pg'",
    'src/modules/auth/services/session.service.ts': "import '../controllers/login.controller.js'",
    'src/modules/auth/repositories/users.repository.ts': "import 'pg'",
    'src/modules/auth/services/a.service.ts': "import './b.service.js'",
    'src/modules/auth/services/b.service.ts': "export * from './c.service.js'",
    'src/modules/auth/services/c.service.ts': "import './a.service.js'",
    'src/shared/models/first.model.ts':
      "import type { Second } from './second.model.js'\nexport type First = { next: Second }",
    'src/shared/models/second.model.ts':
      "import { type First } from './first.model.js'\nexport interface Second { next: First }",
    'tests/example.test.ts': 'type Fixture = string',
  }

  for (const [file, source] of Object.entries(fixtures)) {
    const target = join(root, file)
    await mkdir(dirname(target), { recursive: true })
    await writeFile(target, source)
  }

  await writeFile(
    join(root, 'tsconfig.json'),
    JSON.stringify({ compilerOptions: { module: 'NodeNext', strict: true } }),
  )
  const eslint = new ESLint({
    cwd,
    overrideConfigFile: fileURLToPath(new URL('../../../../../eslint.config.mjs', import.meta.url)),
    overrideConfig: { languageOptions: { parserOptions: { tsconfigRootDir: cwd } } },
  })
  const results = await eslint.lintFiles(['apps/server/**/*.ts'])
  assert.equal(results.length, Object.keys(fixtures).length)
  const errors: string[] = []

  for (const result of results) {
    assert.equal(result.fatalErrorCount, 0, JSON.stringify(result.messages))

    for (const message of result.messages) {
      if (message.ruleId === 'backend/architecture') {
        errors.push(
          result.filePath.slice(root.length + 1).replaceAll('\\', '/') +
            ' ' +
            String(message.messageId),
        )
      }
    }
  }

  assert.deepEqual(errors.sort(), [
    'src/middleware/body.middleware.ts model',
    'src/middleware/body.ts name',
    'src/modules/auth/controllers/login.controller.ts database',
    'src/modules/auth/services/a.service.ts cycle',
    'src/modules/auth/services/b.service.ts cycle',
    'src/modules/auth/services/c.service.ts cycle',
    'src/modules/auth/services/session.service.ts controller',
    'src/modules/auth/session.model.ts name',
  ])
})
