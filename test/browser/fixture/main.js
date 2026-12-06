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

// Bundled by Vite for the browser, as an app would bundle `eaux`, and run in Chromium by `../run.mjs`.

import { failure } from 'eaux'
import { InvalidArgumentError } from 'eaux'
import { isResult } from 'eaux'
import { nothing } from 'eaux'
import { something } from 'eaux'
import { success } from 'eaux'

const captureError = (f) => {
  try {
    f()
  } catch (error) {
    return {
      isInvalidArgumentError: (error instanceof InvalidArgumentError),
      isTypeError: (error instanceof TypeError),
      message: error.message,
      name: error.name,
    }
  }
  return null
}

const run = () => {
  const failed = failure(new Error('Test error'))
  return {
    failureIsFailure: failed.isFailure(),
    failureIsResult: isResult(failed),
    failureMapFailure: failed.mapFailure((error) => error.message).unwrapFailure(),
    invalidFailure: captureError(() => failure(null)),
    invalidMap: captureError(() => something(1).map('f')),
    invalidOr: captureError(() => success(1).or(5)),
    nothingOr: nothing().or(something(2)).unwrap(),
    somethingMap: something(1).map((value) => value + 1).unwrap(),
    successToString: String(success('a')),
  }
}

const resultElement = (() => {
  return document.getElementById('result')
})()

try {
  resultElement.textContent = JSON.stringify({ ok: true, value: run() })
} catch (error) {
  resultElement.textContent = JSON.stringify({ error: String(error), ok: false })
}
