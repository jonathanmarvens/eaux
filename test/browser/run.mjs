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

// Builds `./fixture` with Vite for the browser, as an app would bundle `eaux`, then runs it in headless Chromium.
// Run `pnpm build` first, and `pnpm exec playwright install chromium` once.

import assert from 'node:assert/strict'
import { build } from 'vite'
import { chromium } from 'playwright'
import { cp } from 'node:fs/promises'
import { createServer } from 'node:http'
import { fileURLToPath } from 'node:url'
import { join } from 'node:path'
import { mkdir } from 'node:fs/promises'
import { mkdtemp } from 'node:fs/promises'
import { readFile } from 'node:fs/promises'
import { rm } from 'node:fs/promises'
import { symlink } from 'node:fs/promises'
import { tmpdir } from 'node:os'

const contentTypes = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
}

const expected = {
  failureIsFailure: true,
  failureIsResult: true,
  failureMapFailure: 'Test error',
  invalidFailure: {
    isInvalidArgumentError: true,
    isTypeError: true,
    message: '`failure()`: `error` must not be `null` or `undefined`',
    name: 'InvalidArgumentError',
  },
  invalidMap: {
    isInvalidArgumentError: true,
    isTypeError: true,
    message: '`Maybe#map()`: `f` must be a function',
    name: 'InvalidArgumentError',
  },
  invalidOr: {
    isInvalidArgumentError: true,
    isTypeError: true,
    message: '`Result#or()`: `other` must be a `Result`',
    name: 'InvalidArgumentError',
  },
  nothingOr: 2,
  somethingMap: 2,
  successToString: 'Result{\n  Success{\n    value: a,\n  }\n}',
}

const repositoryPath = (() => {
  return fileURLToPath(new URL('../..', import.meta.url))
})()

const buildFixture = async (workPath) => {
  await cp(fileURLToPath(new URL('./fixture', import.meta.url)), workPath, { recursive: true })
  await mkdir(join(workPath, 'node_modules'))
  // A symlinked install resolves `eaux` through its `exports` map with Vite's browser conditions.
  await symlink(repositoryPath, join(workPath, 'node_modules', 'eaux'), 'dir')
  const outDir = join(workPath, 'dist')
  await build({
    build: {
      emptyOutDir: true,
      outDir,
    },
    configFile: false,
    logLevel: 'warn',
    root: workPath,
  })
  return outDir
}

const serve = async (rootPath) => {
  const server = createServer(async (request, response) => {
    const pathname = new URL(request.url, 'http://localhost').pathname
    const relativePath = (pathname === '/') ?
      'index.html' :
      pathname.slice(1)
    try {
      const body = await readFile(join(rootPath, relativePath))
      const extension = relativePath.slice(relativePath.lastIndexOf('.'))
      response.writeHead(200, { 'content-type': contentTypes[extension] ?? 'application/octet-stream' })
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

const workPath = await mkdtemp(join(tmpdir(), 'eaux-browser-'))
let browser = null
let server = null
try {
  const outDir = await buildFixture(workPath)
  server = await serve(outDir)
  const { port } = server.address()
  browser = await chromium.launch()
  const page = await browser.newPage()
  const pageErrors = []
  const failedRequests = []
  page.on('pageerror', (error) => {
    pageErrors.push(String(error))
  })
  page.on('requestfailed', (request) => {
    failedRequests.push(`${request.url()}: ${request.failure()?.errorText}`)
  })
  await page.goto(`http://127.0.0.1:${port}/`)
  await page.waitForFunction(() => {
    return document.getElementById('result')?.textContent !== 'pending'
  })
  const result = JSON.parse(await page.textContent('#result'))
  assert.deepEqual(pageErrors, [])
  assert.deepEqual(failedRequests, [])
  assert.deepEqual(result, { ok: true, value: expected })
  console.log('ok - eaux runs in Chromium when bundled by Vite')
} finally {
  await browser?.close()
  server?.close()
  await rm(workPath, { force: true, recursive: true })
}
