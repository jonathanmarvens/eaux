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

// Bundled by Vite as an app would bundle the built package, and run in Chromium by `../run.mjs`.

import { failure } from 'eaux'
import { InvalidArgumentError } from 'eaux'
import { isMaybe } from 'eaux'
import { isResult } from 'eaux'
import { nothing } from 'eaux'
import { something } from 'eaux'
import { success } from 'eaux'

const describeError = (f) => {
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

// Loads this page again in an `iframe`, which is another realm with its own copy of the bundle, and returns the values
// that copy made. Module scripts run before the `load` event, so the values are set by then.
const loadFrameValues = async () => {
  const frame = document.createElement('iframe')
  const loaded = new Promise((resolve) => {
    frame.addEventListener('load', resolve, { once: true })
  })
  frame.src = './?frame'
  document.body.append(frame)
  await loaded
  return frame.contentWindow.eauxFrameValues
}

const describeFrameValues = async () => {
  const frameValues = await loadFrameValues()
  return {
    isFromAnotherRealm: !(frameValues.maybe instanceof Object),
    maybeIsMaybe: isMaybe(frameValues.maybe),
    resultIsResult: isResult(frameValues.result),
    somethingAnd: something(1).and(frameValues.maybe).unwrap(),
  }
}

const run = async () => {
  const failed = failure(new Error('Test error'))
  return {
    failureIsFailure: failed.isFailure(),
    failureIsResult: isResult(failed),
    failureMapFailure: failed.mapFailure((error) => error.message).unwrapFailure(),
    frame: await describeFrameValues(),
    invalidFailure: describeError(() => failure(null)),
    invalidMap: describeError(() => something(1).map('f')),
    invalidOr: describeError(() => success(1).or(5)),
    json: JSON.stringify([something(1), nothing(), success('a'), failure('b')]),
    nothingIsMaybe: isMaybe(nothing()),
    nothingOr: nothing().or(something(2)).unwrap(),
    somethingMap: something(1).map((value) => (value + 1)).unwrap(),
    successToString: String(success('a')),
  }
}

const resultElement = (() => {
  return document.getElementById('result')
})()

const isFrame = (() => {
  return new URL(window.location.href).searchParams.has('frame')
})()

if (isFrame) {
  window.eauxFrameValues = {
    maybe: something(2),
    result: failure('Frame error'),
  }
} else {
  try {
    resultElement.textContent = JSON.stringify({ ok: true, value: await run() })
  } catch (error) {
    resultElement.textContent = JSON.stringify({ error: String(error), ok: false })
  }
}
