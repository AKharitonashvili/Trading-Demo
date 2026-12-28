const separated = new Set([
  'TSTypeAliasDeclaration',
  'TSInterfaceDeclaration',
  'IfStatement',
  'ForStatement',
  'ForInStatement',
  'ForOfStatement',
  'WhileStatement',
  'DoWhileStatement',
  'SwitchStatement',
  'TryStatement',
])

function needsSpace(node) {
  return separated.has(node.declaration?.type ?? node.type)
}

export default {
  meta: {
    type: 'layout',
    fixable: 'whitespace',
    schema: [],
    messages: { missing: 'Leave a blank line before this statement.' },
  },
  create(context) {
    const source = context.sourceCode
    const newline = source.text.includes('\r\n') ? '\r\n' : '\n'

    function check({ body }) {
      for (let index = 1; index < body.length; index++) {
        const previous = body[index - 1]
        const current = body[index]

        if (!needsSpace(previous) && !needsSpace(current) && current.type !== 'ReturnStatement') {
          continue
        }

        const between = [previous, ...source.getCommentsBefore(current), current]
        if (
          between.some((node, i) => i > 0 && node.loc.start.line > between[i - 1].loc.end.line + 1)
        ) {
          continue
        }

        const next = between.find((node) => node.loc.start.line > previous.loc.end.line) ?? current
        const anchor = between[between.indexOf(next) - 1]
        const padding = anchor.loc.end.line === next.loc.start.line ? newline.repeat(2) : newline
        context.report({
          node: current,
          messageId: 'missing',
          fix: (fixer) => fixer.insertTextAfter(anchor, padding),
        })
      }
    }

    return { Program: check, BlockStatement: check, TSModuleBlock: check }
  },
}
