// @vitest-environment node
/// <reference types="node" />
/*
 * i18n.test.ts · Every tr('…') call uses a plain text (so Baon stays easy to translate later),
 * and tr() fills {0}, {1}… and drops a "|note". Run: npm test
 */
import fs from 'node:fs'
import path from 'node:path'
import ts from 'typescript'
import { describe, expect, it } from 'vitest'
import { tr } from './i18n.ts'

/** Every source file under src (no tests). */
function sources(dir = 'src'): string[] {
  return fs.readdirSync(dir).flatMap((f) => {
    const p = path.join(dir, f)
    return fs.statSync(p).isDirectory() ? sources(p) : /\.tsx?$/.test(f) && !/\.test\./.test(f) ? [p] : []
  })
}

/** tr() calls whose text isn't a plain string (a later translation couldn't find them). */
function collect() {
  const dynamic: string[] = []
  for (const file of sources()) {
    const sf = ts.createSourceFile(file, fs.readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true, file.endsWith('x') ? ts.ScriptKind.TSX : ts.ScriptKind.TS)
    const visit = (n: ts.Node) => {
      if (ts.isCallExpression(n) && ts.isIdentifier(n.expression) && n.expression.text === 'tr' && n.arguments.length) {
        const a = n.arguments[0]
        if (!ts.isStringLiteral(a) && !ts.isNoSubstitutionTemplateLiteral(a)) dynamic.push(`${file}: ${n.getText().slice(0, 60)}`)
      }
      ts.forEachChild(n, visit)
    }
    visit(sf)
  }
  return { dynamic }
}

describe('tr', () => {
  const { dynamic } = collect()

  it('every tr() uses a plain text', () => {
    expect(dynamic).toEqual([])
  })

  it('fills slots and drops a |note', () => {
    expect(tr('{0} left of {1} this cycle', '₱30', '₱200')).toBe('₱30 left of ₱200 this cycle')
    expect(tr('Save|savings tab')).toBe('Save')
    expect(tr('{0} | Baon Student Budget Tracker', 'Plan')).toBe('Plan | Baon Student Budget Tracker')
  })
})
