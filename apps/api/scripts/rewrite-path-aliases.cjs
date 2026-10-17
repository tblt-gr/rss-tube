const fs = require('node:fs')
const path = require('node:path')
const ts = require('typescript')

const apiDir = path.resolve(__dirname, '..')
const workspaceDir = path.resolve(apiDir, '../..')
const configPath = path.join(apiDir, 'tsconfig.build.json')
const config = ts.getParsedCommandLineOfConfigFile(
  configPath,
  {},
  {
    ...ts.sys,
    onUnRecoverableConfigFileDiagnostic: (diagnostic) => {
      throw new Error(ts.flattenDiagnosticMessageText(diagnostic.messageText, '\n'))
    },
  },
)

if (!config || config.errors.length > 0 || !config.options.outDir) {
  throw new Error('Unable to read the API build configuration')
}

const outDir = config.options.outDir
const aliases = Object.entries(config.options.paths ?? {}).map(([alias, targets]) => {
  if (!alias.endsWith('/*') || targets.length !== 1 || !targets[0].endsWith('/*')) {
    throw new Error(`Unsupported path alias: ${alias}`)
  }

  return {
    prefix: alias.slice(0, -1),
    sourceDir: path.resolve(apiDir, targets[0].slice(0, -1)),
  }
})

function moduleSpecifier(node) {
  const parent = node.parent
  if (
    (ts.isImportDeclaration(parent) || ts.isExportDeclaration(parent)) &&
    parent.moduleSpecifier === node
  ) {
    return true
  }

  if (ts.isExternalModuleReference(parent) && parent.expression === node) {
    return true
  }

  return (
    ts.isCallExpression(parent) &&
    parent.arguments[0] === node &&
    (parent.expression.kind === ts.SyntaxKind.ImportKeyword ||
      (ts.isIdentifier(parent.expression) && parent.expression.text === 'require'))
  )
}

function rewriteFile(filePath) {
  const original = fs.readFileSync(filePath, 'utf8')
  const source = ts.createSourceFile(filePath, original, ts.ScriptTarget.Latest, true)
  const edits = []

  function visit(node) {
    if (ts.isStringLiteral(node) && moduleSpecifier(node)) {
      const alias = aliases.find(({ prefix }) => node.text.startsWith(prefix))
      if (alias) {
        const sourceTarget = path.join(alias.sourceDir, node.text.slice(alias.prefix.length))
        const outputTarget = path.join(outDir, path.relative(workspaceDir, sourceTarget))
        if (!fs.existsSync(`${outputTarget}.js`) && !fs.existsSync(`${outputTarget}.d.ts`)) {
          throw new Error(`Missing build output for ${node.text} in ${filePath}`)
        }
        const relative = path
          .relative(path.dirname(filePath), outputTarget)
          .replaceAll(path.sep, '/')
        edits.push({
          start: node.getStart(source) + 1,
          end: node.getEnd() - 1,
          value: relative.startsWith('.') ? relative : `./${relative}`,
        })
      }
    }
    ts.forEachChild(node, visit)
  }

  visit(source)
  let updated = original
  for (const edit of edits.reverse()) {
    updated = updated.slice(0, edit.start) + edit.value + updated.slice(edit.end)
  }
  if (updated !== original) fs.writeFileSync(filePath, updated)
}

function rewriteDirectory(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const entryPath = path.join(dir, entry.name)
    if (entry.isDirectory()) rewriteDirectory(entryPath)
    else if (entry.name.endsWith('.js') || entry.name.endsWith('.d.ts')) rewriteFile(entryPath)
  }
}

rewriteDirectory(outDir)
