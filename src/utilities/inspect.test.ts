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

/// <reference types="node" />

import { customSymbol } from './inspect'
import { expect } from 'chai'
import { failure } from '../result'
import { inspect } from 'node:util'
import { inspectValue } from './inspect'
import { something } from '../maybe'
import { success } from '../result'
import { suite } from 'mocha'
import { test } from 'mocha'

suite('`inspect`', () => {
  test('`customSymbol`: Is the symbol Node.js uses for custom inspection', async () => {
    expect(customSymbol).to.equal(inspect.custom)
  })

  test('`inspectValue()`: Falls back to `String()` when no `inspect` function is provided', async () => {
    expect(inspectValue('foo', undefined, undefined)).to.equal('foo')
    expect(inspectValue(42, { depth: 2 }, undefined)).to.equal('42')
  })

  test('`inspectValue()`: Calls `inspect` with `depth` decreased by one', async () => {
    const calls: Array<unknown> = []
    const inspectFunction = (value: unknown, options?: { readonly depth?: number | null }) => {
      calls.push(options?.depth)
      return `${value}`
    }
    inspectValue('foo', { depth: 2 }, inspectFunction)
    inspectValue('foo', { depth: null }, inspectFunction)
    inspectValue('foo', { depth: Infinity }, inspectFunction)
    expect(calls).to.deep.equal([1, null, Infinity])
  })

  test('`Maybe`: Renders the contained value with `util.inspect()`', async () => {
    const output = inspect(something('foo'))
    expect(output).to.equal('Maybe{\n  Something{\n    value: \'foo\',\n  }\n}')
  })

  test('`Maybe`: Counts as one level of `depth` for the contained value', async () => {
    const output = inspect(something({ a: { b: { c: 1 } } }), { depth: 2 })
    expect(output).to.include('value: { a: { b: [Object] } }')
  })

  test('`Result`: Renders the contained value or error with `util.inspect()`', async () => {
    expect(inspect(success(42))).to.equal('Result{\n  Success{\n    value: 42,\n  }\n}')
    const output = inspect(failure(new RangeError('Test error')))
    expect(output).to.include('RangeError: Test error')
  })
})
