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

// Runs two checks in headless Chromium:
//
// - `consumer`: bundles the built package with Vite, as an app would, and exercises it, including values made in
//   another realm. Run `pnpm build` first.
// - `unit`: bundles the unit tests with Vite and runs them with Mocha's browser build, leaving out the tests that need
//   Node.js built-ins.
//
// Run `pnpm exec playwright install chromium` once before.

import assert from 'node:assert/strict'
import { build } from 'vite'
import { chromium } from 'playwright'
import { copyFile } from 'node:fs/promises'
import { cp } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { createServer } from 'node:http'
import { extname } from 'node:path'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { mkdtemp } from 'node:fs/promises'
import { readFile } from 'node:fs/promises'
import { rm } from 'node:fs/promises'
import { symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'

const contentTypes = (() => {
  return new Map([
    ['.html', 'text/html; charset=utf-8'],
    ['.js', 'text/javascript; charset=utf-8'],
  ])
})()

const expectedConsumerValue = (() => {
  const invalidArgumentError = {
    isInvalidArgumentError: true,
    isTypeError: true,
    name: 'InvalidArgumentError',
  }
  return {
    failureIsFailure: true,
    failureIsResult: true,
    failureMapFailure: 'Test error',
    frame: {
      isFromAnotherRealm: true,
      maybeIsMaybe: true,
      resultIsResult: true,
      somethingAnd: 2,
    },
    invalidFailure: {
      ...invalidArgumentError,
      message: '`failure()`: `error` must not be `null` or `undefined`',
    },
    invalidMap: {
      ...invalidArgumentError,
      message: '`Maybe#map()`: `f` must be a function',
    },
    invalidOr: {
      ...invalidArgumentError,
      message: '`Result#or()`: `other` must be a `Result`',
    },
    json: '[{"type":"something","value":1},{"type":"nothing"},{"type":"success","value":"a"},'
      + '{"error":"b","type":"failure"}]',
    nothingIsMaybe: true,
    nothingOr: 2,
    somethingMap: 2,
    successToString: 'Result{\n  Success{\n    value: a,\n  }\n}',
  }
})()

const repositoryPath = (() => {
  return fileURLToPath(new URL('../..', import.meta.url))
})()

const require = (() => {
  return createRequire(import.meta.url)
})()

/**
 * Bundles `./consumer` against the built package, installed by a symlink, so Vite resolves `eaux` through its
 * `exports` map with browser conditions.
 */
const buildConsumer = async (workDirectory) => {
  const rootDirectory = join(workDirectory, 'consumer')
  await cp(fileURLToPath(new URL('./consumer', import.meta.url)), rootDirectory, { recursive: true })
  await mkdir(join(rootDirectory, 'node_modules'))
  await symlink(repositoryPath, join(rootDirectory, 'node_modules', 'eaux'), 'dir')
  const outputDirectory = join(workDirectory, 'consumer-output')
  await build({
    build: {
      emptyOutDir: true,
      outDir: outputDirectory,
    },
    configFile: false,
    logLevel: 'warn',
    root: rootDirectory,
  })
  return outputDirectory
}

/**
 * Marks the test files as having side effects. The package is marked `"sideEffects": false`, which is true of the
 * library, but the test files register their tests as a side effect and would otherwise be dropped from the bundle.
 */
const testSideEffectsPlugin = (() => {
  return {
    name: 'eaux-test-side-effects',
    transform: (code, moduleId) => {
      if (!moduleId.endsWith('.test.ts')) {
        return null
      }
      return {
        code,
        moduleSideEffects: true,
      }
    },
  }
})()

/**
 * Bundles `./unit` and the unit tests it imports from `src`, with `mocha` replaced by a shim over the globals that
 * Mocha's browser build defines.
 */
const buildUnit = async (workDirectory) => {
  const publicDirectory = join(workDirectory, 'unit-public')
  await mkdir(publicDirectory)
  await copyFile(join(require.resolve('mocha/package.json'), '..', 'mocha.js'), join(publicDirectory, 'mocha.js'))
  const outputDirectory = join(workDirectory, 'unit-output')
  await build({
    build: {
      // Chai and Sinon make the test bundle large, which does not matter here.
      chunkSizeWarningLimit: 4096,
      emptyOutDir: true,
      outDir: outputDirectory,
    },
    configFile: false,
    logLevel: 'warn',
    plugins: [testSideEffectsPlugin],
    publicDir: publicDirectory,
    resolve: {
      alias: {
        mocha: fileURLToPath(new URL('./unit/mocha-shim.js', import.meta.url)),
      },
    },
    root: fileURLToPath(new URL('./unit', import.meta.url)),
  })
  return outputDirectory
}

const serve = async (rootDirectory) => {
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://127.0.0.1').pathname
    const relativePath = pathname.endsWith('/') ?
      `${pathname.slice(1)}index.html` :
      pathname.slice(1)
    try {
      const body = await readFile(join(rootDirectory, relativePath))
      const contentType = contentTypes.get(extname(relativePath)) ?? 'application/octet-stream'
      response.writeHead(200, { 'content-type': contentType })
      response.end(body)
    } catch {
      response.writeHead(404)
      response.end()
    }
  })
  await new Promise((resolve) => {
    server.listen(0, '127.0.0.1', resolve)
  })
  return server
}

/**
 * Opens the page served from {@link rootDirectory} and returns what it wrote to `#result`, failing on page errors and
 * failed requests.
 */
const runPage = async (browser, rootDirectory) => {
  const server = await serve(rootDirectory)
  const page = await browser.newPage()
  try {
    const failedRequests = []
    const pageErrors = []
    page.on('pageerror', (error) => {
      pageErrors.push(String(error))
    })
    page.on('requestfailed', (request) => {
      failedRequests.push(`${request.url()}: ${request.failure()?.errorText}`)
    })
    await page.goto(`http://127.0.0.1:${server.address().port}/`)
    await page.waitForFunction(() => {
      return (document.getElementById('result')?.textContent !== 'pending')
    })
    const result = JSON.parse(await page.textContent('#result'))
    assert.deepEqual(pageErrors, [])
    assert.deepEqual(failedRequests, [])
    return result
  } finally {
    await page.close()
    server.close()
  }
}

const workDirectory = await mkdtemp(join(tmpdir(), 'eaux-browser-'))
let browser = null
try {
  const consumerDirectory = await buildConsumer(workDirectory)
  const unitDirectory = await buildUnit(workDirectory)
  browser = await chromium.launch()

  const consumerResult = await runPage(browser, consumerDirectory)
  assert.deepEqual(consumerResult, { ok: true, value: expectedConsumerValue })
  console.log('ok - the built package runs in Chromium when bundled by Vite')

  const unitResult = await runPage(browser, unitDirectory)
  assert.deepEqual(unitResult.failures, [])
  assert.ok(unitResult.testCount > 0)
  assert.equal(unitResult.passCount, unitResult.testCount)
  console.log(`ok - ${unitResult.passCount} unit tests pass in Chromium`)
} finally {
  await browser?.close()
  await rm(workDirectory, { force: true, recursive: true })
}
