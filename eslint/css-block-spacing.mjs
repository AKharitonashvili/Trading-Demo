export default {
  meta: {
    type: 'layout',
    fixable: 'whitespace',
    schema: [],
    messages: { missing: 'Leave a blank line between CSS blocks.' },
  },
  create(context) {
    const { text } = context.sourceCode
    const newline = text.includes('\r\n') ? '\r\n' : '\n'

    function checkBlocks({ children }) {
      for (let index = 1; index < children.length; index++) {
        const previous = children[index - 1]
        const current = children[index]
        if (!previous.block || !current.block) {
          continue
        }
        const { end } = previous.loc
        const { start } = current.loc
        if (start.line > end.line + 1) {
          continue
        }
        const gap = text.slice(end.offset, start.offset)
        if (gap.trim()) {
          continue
        }
        const indent = gap.includes('\n') ? gap.slice(gap.lastIndexOf('\n') + 1) : ''
        context.report({
          loc: current.loc,
          messageId: 'missing',
          fix: (fixer) =>
            fixer.replaceTextRange([end.offset, start.offset], newline.repeat(2) + indent),
        })
      }
    }

    return { StyleSheet: checkBlocks, Block: checkBlocks }
  },
}
