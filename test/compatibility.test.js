import assert from 'node:assert/strict'
import test from 'node:test'
import { readFile } from 'node:fs/promises'

const manifest = JSON.parse(await readFile(new URL('../package.json', import.meta.url), 'utf8'))

function parseVersion(text) {
  const match = /^(\d+)\.(\d+)\.(\d+)(?:-([0-9A-Za-z.-]+))?$/.exec(text)
  if (!match) throw new Error(`not a version: ${text}`)
  return {
    major: Number(match[1]),
    minor: Number(match[2]),
    patch: Number(match[3]),
    pre: match[4] === undefined ? [] : match[4].split('.'),
  }
}

function comparePre(a, b) {
  if (a.length === 0 && b.length === 0) return 0
  if (a.length === 0) return 1
  if (b.length === 0) return -1
  for (let index = 0; index < Math.max(a.length, b.length); index++) {
    const left = a[index]
    const right = b[index]
    if (left === undefined) return -1
    if (right === undefined) return 1
    const leftNumber = /^\d+$/.test(left)
    const rightNumber = /^\d+$/.test(right)
    if (leftNumber && rightNumber) {
      const delta = Number(left) - Number(right)
      if (delta !== 0) return Math.sign(delta)
    } else if (leftNumber) return -1
    else if (rightNumber) return 1
    else if (left !== right) return left < right ? -1 : 1
  }
  return 0
}

function compare(left, right) {
  for (const key of ['major', 'minor', 'patch']) {
    if (left[key] !== right[key]) return left[key] < right[key] ? -1 : 1
  }
  return comparePre(left.pre, right.pre)
}

// Caret ranges use the 0.x rule (same major and minor, >= base, prereleases
// graded by semver order), which is how DSH evaluates `engines.dsh`.
function satisfies(version, range) {
  const parsed = parseVersion(version)
  return range.split('||').map((clause) => clause.trim()).filter(Boolean).some((clause) => {
    assert.ok(clause.startsWith('^'), `unsupported range clause: ${clause}`)
    const base = parseVersion(clause.slice(1))
    return parsed.major === base.major && parsed.minor === base.minor && compare(parsed, base) >= 0
  })
}

test('engines.dsh accepts DSH 0.4.0-rc.1 while keeping 0.3.x support', () => {
  const range = manifest.engines.dsh
  for (const version of ['0.3.0-rc.4', '0.3.0-rc.5', '0.3.0', '0.3.9', '0.4.0-rc.1', '0.4.0', '0.4.1']) {
    assert.equal(satisfies(version, range), true, `${version} should satisfy ${range}`)
  }
  for (const version of ['0.2.9', '0.3.0-rc.3', '0.4.0-alpha.3', '0.5.0']) {
    assert.equal(satisfies(version, range), false, `${version} should not satisfy ${range}`)
  }
})

test('Node.js engine stays at >=22', () => {
  assert.equal(manifest.engines.node, '>=22')
})
