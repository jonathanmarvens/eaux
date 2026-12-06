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

// Checks the built package the way consumers load it: by its own name, so its `exports` map is what resolves it.
// This is plain JavaScript run by Node.js itself, without a TypeScript loader, so Node.js's own resolution is what is
// tested. Run `pnpm build` first.

import assert from 'node:assert/strict'
import { copyFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { join } from 'node:path'
import { mkdtemp } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { readFile } from 'node:fs/promises'
import { rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'

const distributionUrl = (() => {
  return new URL('../../dist/index.mjs', import.meta.url)
})()

const require = (() => {
  return createRequire(import.meta.url)
})()

const checks = [
  {
    name: 'the build has no `node:` specifiers',
    run: async () => {
      const source = await readFile(distributionUrl, 'utf8')
      assert.equal(source.includes('node:'), false)
    },
  },
  {
    name: 'the build has no `await`',
    run: async () => {
      const source = await readFile(distributionUrl, 'utf8')
      assert.equal(/\bawait\b/u.test(source), false)
    },
  },
  {
    name: '`import` resolves through `exports`',
    run: async () => {
      const eaux = await import('eaux')
      assert.equal(eaux.success(1).map((value) => (value + 1)).unwrap(), 2)
    },
  },
  {
    name: '`require()` resolves through `exports`',
    run: async () => {
      const eaux = require('eaux')
      assert.equal(eaux.something(1).map((value) => (value + 1)).unwrap(), 2)
    },
  },
  {
    name: '`import` and `require()` share one module instance',
    run: async () => {
      const imported = await import('eaux')
      const required = require('eaux')
      assert.equal(imported, required)
    },
  },
  {
    name: 'values from another copy of the package are recognized',
    run: async () => {
      const copyDirectory = await mkdtemp(join(tmpdir(), 'eaux-copy-'))
      try {
        const copyPath = join(copyDirectory, 'index.mjs')
        await copyFile(distributionUrl, copyPath)
        const original = await import('eaux')
        const copy = await import(pathToFileURL(copyPath).href)
        assert.notEqual(original.something, copy.something)
        assert.equal(original.isMaybe(copy.something(1)), true)
        assert.equal(original.isResult(copy.failure('Test error')), true)
        assert.equal(copy.isMaybe(original.nothing()), true)
        assert.equal(original.something(1).and(copy.something(2)).unwrap(), 2)
        assert.equal(original.success(1).andThen(() => copy.success(2)).unwrap(), 2)
      } finally {
        await rm(copyDirectory, { force: true, recursive: true })
      }
    },
  },
  {
    name: 'invalid arguments throw `InvalidArgumentError` from the minified build',
    run: async () => {
      const eaux = await import('eaux')
      const cases = [
        {
          expectedMessage: '`failure()`: `error` must not be `null` or `undefined`',
          f: () => eaux.failure(null),
        },
        {
          expectedMessage: '`failure()`: `error` must not be `null` or `undefined`',
          f: () => eaux.failure(undefined),
        },
        {
          expectedMessage: '`Maybe#map()`: `f` must be a function',
          f: () => eaux.something(1).map('f'),
        },
        {
          expectedMessage: '`Result#or()`: `other` must be a `Result`',
          f: () => eaux.success(1).or(5),
        },
      ]
      for (const { expectedMessage, f } of cases) {
        assert.throws(f, (error) => {
          return (
            (error instanceof eaux.InvalidArgumentError) &&
            (error instanceof TypeError) &&
            (error.message === expectedMessage)
          )
        })
      }
    },
  },
  {
    name: '`JSON.stringify()` uses the tagged JSON form',
    run: async () => {
      const eaux = await import('eaux')
      const json = JSON.stringify([eaux.something(1), eaux.failure('Test error')])
      assert.equal(json, '[{"type":"something","value":1},{"error":"Test error","type":"failure"}]')
    },
  },
]

let failureCount = 0
for (const check of checks) {
  try {
    await check.run()
    console.log(`ok - ${check.name}`)
  } catch (error) {
    failureCount += 1
    console.log(`not ok - ${check.name}`)
    console.log(error)
  }
}
console.log(`${checks.length - failureCount}/${checks.length} package checks passed`)
process.exitCode = (failureCount === 0) ?
  0 :
  1
