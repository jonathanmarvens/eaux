/*
 *******************************************************************************
 * Copyright © 2024-present Jonathan Barronville <jonathanmarvens@proton.me>   *
 *                                                                             *
 * Licensed under the Apache License, Version 2.0 (the "License"); you may not *
 * use this file except in compliance with the License.                        *
 * You may obtain a copy of the License at                                     *
 *                                                                             *
 *     http://www.apache.org/licenses/LICENSE-2.0                              *
 *                                                                             *
 * Unless required by applicable law or agreed to in writing, software         *
 * distributed under the License is distributed on an "AS IS" BASIS, WITHOUT   *
 * WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.            *
 * See the License for the specific language governing permissions and         *
 * limitations under the License.                                              *
 *******************************************************************************
 */

// Checks the built package the way consumers load it: through its own name, so the `exports` map is what resolves
// it. Run `pnpm build` first.

import assert from 'node:assert/strict'
import { createRequire } from 'node:module'
import { readFile } from 'node:fs/promises'

const distUrl = (() => {
  return new URL('../../dist/index.mjs', import.meta.url)
})()

const require = (() => {
  return createRequire(import.meta.url)
})()

const checks = [
  ['dist has no `node:` specifiers', async () => {
    const source = await readFile(distUrl, 'utf8')
    assert.equal(source.includes('node:'), false)
  }],
  ['dist has no `await`', async () => {
    const source = await readFile(distUrl, 'utf8')
    assert.equal(/\bawait\b/u.test(source), false)
  }],
  ['`import` resolves through `exports`', async () => {
    const eaux = await import('eaux')
    assert.equal(typeof eaux.success, 'function')
    assert.equal(eaux.success(1).map((value) => value + 1).unwrap(), 2)
  }],
  ['`require()` resolves through `exports`', async () => {
    const eaux = require('eaux')
    assert.equal(typeof eaux.success, 'function')
    assert.equal(eaux.something(1).map((value) => value + 1).unwrap(), 2)
  }],
  ['`import` and `require()` share one module instance', async () => {
    const imported = await import('eaux')
    const required = require('eaux')
    assert.equal(imported.isResult(required.success(1)), true)
    assert.equal(required.isMaybe(imported.nothing()), true)
  }],
  ['invalid arguments throw `InvalidArgumentError` from the minified build', async () => {
    const eaux = await import('eaux')
    const cases = [
      [() => eaux.failure(null), '`failure()`: `error` must not be `null` or `undefined`'],
      [() => eaux.failure(undefined), '`failure()`: `error` must not be `null` or `undefined`'],
      [() => eaux.something(1).map('f'), '`Maybe#map()`: `f` must be a function'],
      [() => eaux.success(1).or(5), '`Result#or()`: `other` must be a `Result`'],
    ]
    for (const [f, message] of cases) {
      assert.throws(f, (error) => {
        return (error instanceof eaux.InvalidArgumentError) && (error instanceof TypeError) && (error.message === message)
      })
    }
  }],
]

let failed = 0
for (const [name, check] of checks) {
  try {
    await check()
    console.log(`ok - ${name}`)
  } catch (error) {
    failed += 1
    console.log(`not ok - ${name}`)
    console.log(error)
  }
}
console.log(`${checks.length - failed}/${checks.length} package checks passed`)
process.exitCode = (failed === 0) ?
  0 :
  1
