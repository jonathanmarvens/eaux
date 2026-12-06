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

// Runs the unit tests in the browser. The tests that need Node.js built-ins are left out.

import.meta.glob(['../../../src/**/*.test.ts', '!../../../src/utilities/inspect.test.ts'], { eager: true })

const resultElement = (() => {
  return document.getElementById('result')
})()

const failures = []
const passes = []
const runner = globalThis.mocha.run()
runner.on('fail', (test, error) => {
  failures.push({
    message: String(error?.message ?? error),
    title: test.fullTitle(),
  })
})
runner.on('pass', (test) => {
  passes.push(test.fullTitle())
})
runner.on('end', () => {
  resultElement.textContent = JSON.stringify({
    failures,
    passCount: passes.length,
    testCount: runner.total,
  })
})
