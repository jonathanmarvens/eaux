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
import { failure } from './result'
import { isMaybe } from './maybe'
import { isResult } from './result'
import type Maybe from './maybe'
import { nothing } from './maybe'
import type Result from './result'
import { something } from './maybe'
import { success } from './result'
import { suite } from 'mocha'
import { test } from 'mocha'
import { VERSION } from './index'

/**
 * Resolves to `true` only if {@link TActual} and {@link TExpected} are the same type.
 */
type IsExact<TActual, TExpected> =
  (<TProbe>() => TProbe extends TActual ? 1 : 2) extends (<TProbe>() => TProbe extends TExpected ? 1 : 2) ?
    true :
    false

/**
 * Fails type-checking unless {@link TCondition} is `true`.
 */
function assertType<TCondition extends true>(): TCondition | undefined {
  return undefined
}

suite('Typing', () => {
  test('`nothing()`, `something()`, `failure()`, and `success()`: Infer `never` for the side they cannot hold', async () => {
    const empty = nothing()
    assertType<IsExact<typeof empty, Maybe<never>>>()
    const contained = something(42)
    assertType<IsExact<typeof contained, Maybe<number>>>()
    const failed = failure('Test error')
    assertType<IsExact<typeof failed, Result<never, string>>>()
    const succeeded = success(42)
    assertType<IsExact<typeof succeeded, Result<number, never>>>()
    expect(empty.isNothing()).to.be.true
    expect(contained.isSomething()).to.be.true
    expect(failed.isFailure()).to.be.true
    expect(succeeded.isSuccess()).to.be.true
  })

  test('`Maybe#or()` and `Result#and()`/`#andThen()`/`#or()`: Combine both sides into unions', async () => {
    const orMaybe = nothing().or(something('foo'))
    assertType<IsExact<typeof orMaybe, Maybe<string>>>()
    const andResult = success(42).and(failure('Test error'))
    assertType<IsExact<typeof andResult, Result<never, string>>>()
    const andThenResult = success(42).andThen((value) => {
      return (value > 0) ?
        success(`${value}`) :
        failure(new RangeError('Test error'))
    })
    assertType<IsExact<typeof andThenResult, Result<string, RangeError>>>()
    const orResult = failure('Test error').or(success(42))
    assertType<IsExact<typeof orResult, Result<number, never>>>()
    expect(orMaybe.unwrap()).to.equal('foo')
    expect(andResult.unwrapFailure()).to.equal('Test error')
    expect(andThenResult.unwrap()).to.equal('42')
    expect(orResult.unwrap()).to.equal(42)
  })
})

suite('Serialization', () => {
  test('`Maybe#toJSON()`: Returns a tagged JSON form that `JSON.stringify()` uses', async () => {
    expect(something(42).toJSON()).to.deep.equal({ type: 'something', value: 42 })
    expect(nothing().toJSON()).to.deep.equal({ type: 'nothing' })
    expect(JSON.stringify(something(something('foo')))).to.equal(
      '{"type":"something","value":{"type":"something","value":"foo"}}',
    )
  })

  test('`Result#toJSON()`: Returns a tagged JSON form that `JSON.stringify()` uses', async () => {
    expect(success(42).toJSON()).to.deep.equal({ type: 'success', value: 42 })
    expect(failure('Test error').toJSON()).to.deep.equal({ error: 'Test error', type: 'failure' })
    expect(JSON.stringify([success(nothing()), failure({ code: 1 })])).to.equal(
      '[{"type":"success","value":{"type":"nothing"}},{"error":{"code":1},"type":"failure"}]',
    )
  })
})

suite('Identity', () => {
  test('`isMaybe()` and `isResult()`: Recognize values by a registered symbol that includes the major version', async () => {
    const majorVersion = VERSION.split('.', 1)[0]
    const maybeBrand = Symbol.for(`eaux@${majorVersion}/Maybe`)
    const resultBrand = Symbol.for(`eaux@${majorVersion}/Result`)
    expect(maybeBrand in something(42)).to.be.true
    expect(maybeBrand in nothing()).to.be.true
    expect(resultBrand in success(42)).to.be.true
    expect(resultBrand in failure('Test error')).to.be.true
    expect(isMaybe(success(42))).to.be.false
    expect(isResult(something(42))).to.be.false
    expect(isMaybe({})).to.be.false
    expect(isResult(Object.create(null))).to.be.false
  })

  test('`isMaybe()` and `isResult()`: Do not expose the marker as an own or enumerable property', async () => {
    expect(Object.getOwnPropertySymbols(something(42))).to.deep.equal([])
    expect(Object.keys(success(42))).to.deep.equal([])
  })
})
