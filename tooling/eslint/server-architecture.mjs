import path from 'node:path'
import ts from 'typescript'

const roles = new Map(
  Object.entries({
    controllers: 'controller',
    services: 'service',
    repositories: 'repository',
    validators: 'validator',
    middleware: 'middleware',
    models: 'model',
    handlers: 'handler',
    config: 'config',
    logging: 'logger',
    exchanges: 'adapter',
  }),
)

function validName(file) {
  if (file === 'app.ts' || file === 'server.ts') {
    return true
  }
  const name = path.basename(file)
  const folder = path.basename(path.dirname(file))
  const match = /^[a-z][a-z0-9-]*\.([a-z]+)\.ts$/.exec(name)
  if (!match) {
    return false
  }
  const role = match[1]
  if (roles.has(folder)) {
    return roles.get(folder) === role
  }
  if (/^modules\/[^/]+\/[^/]+$/.test(file)) {
    return role === 'routes'
  }
  return ![...roles.values(), 'routes'].includes(role)
}

function runtimeModule(statement) {
  if (!ts.isImportDeclaration(statement) && !ts.isExportDeclaration(statement)) {
    return
  }
  const clause = statement.importClause ?? statement.exportClause
  if (statement.isTypeOnly || clause?.isTypeOnly) {
    return
  }
  const elements = clause?.namedBindings?.elements ?? clause?.elements
  if (!clause?.name && elements?.length && elements.every((item) => item.isTypeOnly)) {
    return
  }
  return statement.moduleSpecifier
}

function reaches(file, target, checker, visited) {
  if (file === target) {
    return true
  }
  if (!file || file.isDeclarationFile || visited.has(file)) {
    return false
  }
  visited.add(file)
  for (const statement of file.statements) {
    const source = runtimeModule(statement)
    if (
      source?.text.startsWith('.') &&
      reaches(checker.getSymbolAtLocation(source)?.valueDeclaration, target, checker, visited)
    ) {
      return true
    }
  }
  return false
}

export default {
  meta: {
    type: 'problem',
    schema: [],
    messages: {
      name: 'Use <name>.<role>.ts with the role matching its folder. Only app.ts and server.ts omit the role.',
      model: 'Move this declaration to the owning models/*.model.ts file.',
      database: 'Keep pg access in repositories or database infrastructure.',
      controller: 'Services must not depend on controllers.',
      cycle: 'This import creates a runtime module cycle through {{source}}.',
    },
  },
  create(context) {
    const file = context.filename.replaceAll('\\', '/').split('/apps/server/src/').at(-1)
    const services = context.sourceCode.parserServices
    const checker = services.program.getTypeChecker()
    const visited = new Set()

    function checkModel(node) {
      if (!file.endsWith('.model.ts')) {
        context.report({ node, messageId: 'model' })
      }
    }

    function checkImport(node) {
      const source = node.source?.value
      if (typeof source !== 'string') {
        return
      }
      if (file.endsWith('.controller.ts') && /^pg(?:\/|$)/.test(source)) {
        context.report({ node, messageId: 'database' })
      }
      if (file.endsWith('.service.ts') && source.endsWith('.controller.js')) {
        context.report({ node, messageId: 'controller' })
      }
      const statement = services.esTreeNodeToTSNodeMap.get(node)
      const specifier = runtimeModule(statement)
      if (!source.startsWith('.') || !specifier) {
        return
      }
      const dependency = checker.getSymbolAtLocation(specifier)?.valueDeclaration
      if (reaches(dependency, statement.getSourceFile(), checker, visited)) {
        context.report({ node, messageId: 'cycle', data: { source } })
      }
    }

    return {
      Program(node) {
        if (!validName(file)) {
          context.report({ node, messageId: 'name' })
        }
      },
      TSTypeAliasDeclaration: checkModel,
      TSInterfaceDeclaration: checkModel,
      TSEnumDeclaration: checkModel,
      ImportDeclaration: checkImport,
      ImportExpression: checkImport,
      ExportNamedDeclaration: checkImport,
      ExportAllDeclaration: checkImport,
    }
  },
}
