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

import { expect } from 'chai'
import { failure } from '../result'
import InvalidArgumentError from './invalid-argument'
import { nothing } from '../maybe'
import { something } from '../maybe'
import { success } from '../result'
import { suite } from 'mocha'
import { test } from 'mocha'

suite('`InvalidArgumentError`', () => {
  test('`InvalidArgumentError`: Is a `TypeError` named `InvalidArgumentError`', async () => {
    const error = new InvalidArgumentError('Test message')
    expect(error).to.be.instanceOf(InvalidArgumentError)
    expect(error).to.be.instanceOf(TypeError)
    expect(error.message).to.equal('Test message')
    expect(error.name).to.equal('InvalidArgumentError')
  })

  test('`failure()`: Throws an `InvalidArgumentError` if `error` is `null` or `undefined`', async () => {
    const message = '`failure()`: `error` must not be `null` or `undefined`'
    expect(function () {
      failure(null as never)
    }).to.throw(InvalidArgumentError, message)
    expect(function () {
      failure(undefined as never)
    }).to.throw(InvalidArgumentError, message)
  })

  test('`Maybe#filter()`: Throws an `InvalidArgumentError` if `predicate` does not return a boolean', async () => {
    const value = something(42)
    expect(function () {
      value.filter((() => 1) as never)
    }).to.throw(InvalidArgumentError, '`Maybe#filter()`: `predicate` must return a boolean')
  })

  test('`Maybe#map()`: Throws an `InvalidArgumentError` if `f` is not a function', async () => {
    const message = '`Maybe#map()`: `f` must be a function'
    expect(function () {
      something(42).map('f' as never)
    }).to.throw(InvalidArgumentError, message)
    expect(function () {
      nothing().map('f' as never)
    }).to.throw(InvalidArgumentError, message)
  })

  test('`Result#andThen()`: Throws an `InvalidArgumentError` if `f` does not return a `Result`', async () => {
    const value = success(42)
    expect(function () {
      value.andThen((() => 1) as never)
    }).to.throw(InvalidArgumentError, '`Result#andThen()`: `f` must return a `Result`')
  })

  test('`Result#mapFailure()`: Throws an `InvalidArgumentError` if `f` returns `null` or `undefined`', async () => {
    const value = failure(new Error('Test error'))
    expect(function () {
      value.mapFailure((() => null) as never)
    }).to.throw(InvalidArgumentError, '`Result#mapFailure()`: `f` must not return `null` or `undefined`')
  })

  test('`Result#or()`: Throws an `InvalidArgumentError` if `other` is not a `Result`', async () => {
    const value = success(42)
    expect(function () {
      value.or(5 as never)
    }).to.throw(InvalidArgumentError, '`Result#or()`: `other` must be a `Result`')
  })
})
