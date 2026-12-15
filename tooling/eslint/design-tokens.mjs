const spacing = /^(?:(?:scroll-)?(?:margin|padding)(?:-.+)?|(?:row-|column-)?gap|border-spacing)$/
const radius = /^border(?:-.+)?-radius$/
const motion = /^(?:transition|animation)(?:-(?:duration|delay|timing-function))?$/
const easing = /^(?:ease(?:-in|-out|-in-out)?|linear|step-start|step-end)$/
const colorFunctions = /^(?:rgba?|hsla?|hwb|(?:ok)?l(?:ab|ch)|color|device-cmyk)$/

function tokenKind(property, node, lexer) {
  const name = node.name?.toLowerCase()
  if (node.type === 'Hash' || (node.type === 'Function' && colorFunctions.test(name))) {
    return 'color'
  }
  if (
    node.type === 'Identifier' &&
    /color|background|border|outline|shadow|fill|stroke|decoration/.test(property) &&
    name !== 'transparent' &&
    lexer.matchType('named-color', node).matched
  ) {
    return 'color'
  }
  if (node.type === 'Dimension' || node.type === 'Percentage') {
    if (Number(node.value) === 0) {
      return
    }
    if (spacing.test(property)) {
      return 'spacing'
    }
    if (radius.test(property)) {
      return 'radius'
    }
    if (motion.test(property) && /^(?:ms|s)$/i.test(node.unit)) {
      return 'duration'
    }
  }
  if (motion.test(property) && (easing.test(name) || name === 'cubic-bezier' || name === 'steps')) {
    return 'easing'
  }
}

export default {
  meta: {
    type: 'suggestion',
    schema: [],
    messages: { reuse: 'Replace "{{value}}" with a shared {{kind}} token from global.css.' },
  },
  create(context) {
    const source = context.sourceCode
    return {
      Declaration(declaration) {
        const property = declaration.property.toLowerCase()
        if (property.startsWith('--')) {
          return
        }
        function check(node) {
          const kind = tokenKind(property, node, source.lexer)
          if (kind) {
            context.report({
              loc: node.loc,
              messageId: 'reuse',
              data: { kind, value: source.getText(node) },
            })
          } else if (node.children) {
            node.children.forEach(check)
          }
        }
        check(declaration.value)
      },
    }
  },
}
