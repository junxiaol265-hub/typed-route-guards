import assert from 'node:assert/strict'
import { readFile } from 'node:fs/promises'
import { test } from 'node:test'
import { stripTypeScriptTypes } from 'node:module'
import { SourceTextModule, SyntheticModule } from 'node:vm'

const source = stripTypeScriptTypes(
  await readFile(new URL('./src/useRequireMember.ts', import.meta.url), 'utf8'),
)
const connected = { isConnected: true, isLoading: false, isError: false, isMember: false }

async function fixture(initialPath) {
  const history = ['/previous', initialPath]
  const push = []
  const replace = []
  const module = new SourceTextModule(source)
  const router = {
    push(path) {
      push.push(path)
      history.push(path)
    },
    replace(path) {
      replace.push(path)
      history[history.length - 1] = path
    },
  }

  await module.link((name) => {
    if (name === 'react') {
      return new SyntheticModule(['useEffect'], function () {
        this.setExport('useEffect', (effect) => effect())
      })
    }
    assert.equal(name, 'next/navigation')
    return new SyntheticModule(['useRouter'], function () {
      this.setExport('useRouter', () => router)
    })
  })
  await module.evaluate()

  return {
    guards: module.namespace,
    expectRedirect(target) {
      assert.deepEqual(push, [])
      assert.deepEqual(replace, [target])
      assert.equal(history.pop(), target)
      assert.equal(history.at(-1), '/previous')
    },
    expectNoRedirect() {
      assert.deepEqual(push, [])
      assert.deepEqual(replace, [])
      assert.deepEqual(history, ['/previous', initialPath])
    },
  }
}

for (const [name, overrides, options, target] of [
  ['redirects a non-member', {}, {}, '/register'],
  ['uses a custom member destination', {}, { memberRedirect: '/join' }, '/join'],
  ['uses a custom disconnected destination', { isConnected: false }, { disconnectedRedirect: '/welcome' }, '/welcome'],
  ['waits while a disconnected wallet is restoring', { isConnected: false, isLoading: true }, {}, null],
  ['leaves membership read failures on the current page', { isError: true }, {}, null],
  ['honors a waived membership check', {}, { memberRedirect: null }, null],
  ['allows members to stay', { isMember: true }, {}, null],
]) {
  test(`member-only guard ${name}`, async () => {
    const { guards, expectRedirect, expectNoRedirect } = await fixture('/dashboard')
    const userData = { ...connected, ...overrides }
    const result = guards.useRequireMember({ userData, ...options })
    assert.equal(result.isResolving, userData.isLoading)
    assert.equal(result.userData, userData)
    assert.equal(result.redirectTo, target)
    if (target === null) expectNoRedirect()
    else expectRedirect(target)
  })
}

for (const [name, overrides, shouldRedirect] of [
  ['redirects a connected member', { isMember: true }, true],
  ['waits while membership is loading', { isLoading: true, isMember: true }, false],
  ['keeps a non-member on the page', {}, false],
  ['keeps a disconnected visitor on the page', { isConnected: false, isMember: true }, false],
]) {
  test(`registration guard ${name}`, async () => {
    const { guards, expectRedirect, expectNoRedirect } = await fixture('/register')
    const userData = { ...connected, ...overrides }
    const result = guards.useRedirectIfMember('/dashboard', userData)
    assert.equal(result.isResolving, userData.isLoading)
    assert.equal(result.shouldRedirect, shouldRedirect)
    if (shouldRedirect) expectRedirect('/dashboard')
    else expectNoRedirect()
  })
}
