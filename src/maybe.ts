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

import { createBrand } from './utilities/brand'
import { customSymbol as customInspectSymbol } from './utilities/inspect'
import ExpectationError from './error/expectation'
import { failure } from './result'
import { hasBrand } from './utilities/brand'
import ImproperUnwrapError from './error/improper-unwrap'
import type { InspectFunction } from './utilities/inspect'
import type { InspectOptions } from './utilities/inspect'
import { inspectValue } from './utilities/inspect'
import invariant from './utilities/invariant'
import isContainableError from './utilities/is-containable-error'
import type Result from './result'
import { success } from './result'
import UnreachableCodeError from './error/unreachable-code'

/**
 * The JSON form of a `Nothing` {@link Maybe}.
 */
interface NothingJson {
  readonly type: 'nothing'
}

/**
 * The JSON form of a `Something` {@link Maybe}.
 */
interface SomethingJson<TValue> {
  readonly type: 'something'
  readonly value: TValue
}

/**
 * The JSON form of a {@link Maybe}, as returned by {@link Maybe.toJSON}.
 */
type MaybeJson<TValue> =
  NothingJson | SomethingJson<TValue>

const maybeBrand = (() => {
  return createBrand('Maybe')
})()

/**
 * A robust abstraction for handling optional values.
 */
abstract class Maybe<TValue> {
  protected constructor() { }

  protected get [maybeBrand](): true {
    return true
  }

  #convertToString(toStringFunction: (value: unknown) => string): string {
    if (this.isSomething()) {
      const value = this.unwrap()
      const valueString = toStringFunction(value)
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n')
        .trimStart()
      return `
Maybe{
  Something{
    value: ${valueString},
  }
}
        `.trim()
    } else if (this.isNothing()) {
      return `
Maybe{
  Nothing{}
}
        `.trim()
    } else {
      throw new UnreachableCodeError('Reached an unreachable code path')
    }
  }

  protected abstract _and<TOtherValue>(other: Maybe<TOtherValue>): Maybe<TOtherValue>

  protected abstract _andThen<TOtherValue>(f: (value: TValue) => Maybe<TOtherValue>): Maybe<TOtherValue>

  protected abstract _expect(message: string): TValue

  protected abstract _filter(predicate: (value: TValue) => boolean): Maybe<TValue>

  protected abstract _getSuccessOr<TError extends NonNullable<unknown>>(error: TError): Result<TValue, TError>

  protected abstract _inspect(f: (value: TValue) => void): Maybe<TValue>

  protected abstract _isNothing(): boolean

  protected abstract _isNothingOr(predicate: (value: TValue) => boolean): boolean

  protected abstract _isSomething(): boolean

  protected abstract _isSomethingAnd(predicate: (value: TValue) => boolean): boolean

  protected abstract _map<TNewValue>(f: (value: TValue) => TNewValue): Maybe<TNewValue>

  protected abstract _or<TOtherValue>(other: Maybe<TOtherValue>): Maybe<TValue | TOtherValue>

  protected abstract _toJSON(): MaybeJson<TValue>

  protected abstract _unwrap(): TValue

  /**
   * If this is a `Something` {@link Maybe}, returns {@link other}.
   * If this is a `Nothing` {@link Maybe}, returns this {@link Maybe}.
   *
   * @param other The {@link Maybe} to return if this is a `Something` {@link Maybe}.
   */
  public and<TOtherValue>(other: Maybe<TOtherValue>): Maybe<TOtherValue> {
    invariant(isMaybe(other), '`Maybe#and()`: `other` must be a `Maybe`')
    return this._and(other)
  }

  /**
   * If this is a `Something` {@link Maybe}, returns the result of applying {@link f} to the contained value.
   * If this is a `Nothing` {@link Maybe}, returns this {@link Maybe}.
   *
   * @param f The function to apply to the contained value.
   */
  public andThen<TOtherValue>(f: (value: TValue) => Maybe<TOtherValue>): Maybe<TOtherValue> {
    invariant(typeof f === 'function', '`Maybe#andThen()`: `f` must be a function')
    return this._andThen(f)
  }

  /**
   * If this is a `Something` {@link Maybe}, returns the contained value.
   * If this is a `Nothing` {@link Maybe}, throws an {@link ExpectationError} with the provided {@link message}.
   *
   * @param message The message to include in the {@link ExpectationError}.
   */
  public expect(message: string): TValue {
    invariant(typeof message === 'string', '`Maybe#expect()`: `message` must be a string')
    return this._expect(message)
  }

  /**
   * If this is a `Something` {@link Maybe}, returns this {@link Maybe} if the contained value satisfies the provided
   * {@link predicate}, and a `Nothing` {@link Maybe} otherwise.
   * If this is a `Nothing` {@link Maybe}, returns this {@link Maybe}.
   *
   * @param predicate The predicate to apply to the contained value.
   */
  public filter(predicate: (value: TValue) => boolean): Maybe<TValue> {
    invariant(typeof predicate === 'function', '`Maybe#filter()`: `predicate` must be a function')
    return this._filter(predicate)
  }

  /**
   * If this is a `Something` {@link Maybe}, returns a `Success` {@link Result} containing the contained value.
   * If this is a `Nothing` {@link Maybe}, returns a `Failure` {@link Result} containing the provided {@link error}.
   *
   * @param error The error to include in the `Failure` {@link Result}.
   */
  public getSuccessOr<TError extends NonNullable<unknown>>(error: TError): Result<TValue, TError> {
    invariant(isContainableError(error), '`Maybe#getSuccessOr()`: `error` must not be `null` or `undefined`')
    return this._getSuccessOr(error)
  }

  /**
   * If this is a `Something` {@link Maybe}, applies {@link f} to the contained value and returns this {@link Maybe}.
   * If this is a `Nothing` {@link Maybe}, returns this {@link Maybe}.
   *
   * @param f The function to apply to the contained value.
   */
  public inspect(f: (value: TValue) => void): Maybe<TValue> {
    invariant(typeof f === 'function', '`Maybe#inspect()`: `f` must be a function')
    return this._inspect(f)
  }

  /**
   * If this is a `Something` {@link Maybe}, returns `false`.
   * If this is a `Nothing` {@link Maybe}, returns `true`.
   */
  public isNothing(): boolean {
    return this._isNothing()
  }

  /**
   * If this is a `Something` {@link Maybe}, returns the result of applying {@link predicate} to the contained value.
   * If this is a `Nothing` {@link Maybe}, returns `true`.
   *
   * @param predicate The predicate to apply to the contained value.
   */
  public isNothingOr(predicate: (value: TValue) => boolean): boolean {
    invariant(typeof predicate === 'function', '`Maybe#isNothingOr()`: `predicate` must be a function')
    return this._isNothingOr(predicate)
  }

  /**
   * If this is a `Something` {@link Maybe}, returns `true`.
   * If this is a `Nothing` {@link Maybe}, returns `false`.
   */
  public isSomething(): boolean {
    return this._isSomething()
  }

  /**
   * If this is a `Something` {@link Maybe}, returns the result of applying {@link predicate} to the contained value.
   * If this is a `Nothing` {@link Maybe}, returns `false`.
   *
   * @param predicate The predicate to apply to the contained value.
   */
  public isSomethingAnd(predicate: (value: TValue) => boolean): boolean {
    invariant(typeof predicate === 'function', '`Maybe#isSomethingAnd()`: `predicate` must be a function')
    return this._isSomethingAnd(predicate)
  }

  /**
   * If this is a `Something` {@link Maybe}, returns a `Something` {@link Maybe} containing the result of applying
   * {@link f} to the contained value.
   * If this is a `Nothing` {@link Maybe}, returns this {@link Maybe}.
   *
   * @param f The function to apply to the contained value.
   */
  public map<TNewValue>(f: (value: TValue) => TNewValue): Maybe<TNewValue> {
    invariant(typeof f === 'function', '`Maybe#map()`: `f` must be a function')
    return this._map(f)
  }

  /**
   * If this is a `Something` {@link Maybe}, returns this {@link Maybe}.
   * If this is a `Nothing` {@link Maybe}, returns {@link other}.
   *
   * @param other The {@link Maybe} to return if this is a `Nothing` {@link Maybe}.
   */
  public or<TOtherValue = TValue>(other: Maybe<TOtherValue>): Maybe<TValue | TOtherValue> {
    invariant(isMaybe(other), '`Maybe#or()`: `other` must be a `Maybe`')
    return this._or(other)
  }

  /**
   * Returns the JSON form of this {@link Maybe}, which {@link JSON.stringify} uses.
   * If this is a `Something` {@link Maybe}, returns `{ type: 'something', value }`.
   * If this is a `Nothing` {@link Maybe}, returns `{ type: 'nothing' }`.
   */
  public toJSON(): MaybeJson<TValue> {
    return this._toJSON()
  }

  /**
   * Returns a readable rendering of this {@link Maybe}, using {@link String} for the contained value.
   */
  public toString(): string {
    return this.#convertToString((value) => `${value}`)
  }

  /**
   * If this is a `Something` {@link Maybe}, returns the contained value.
   * If this is a `Nothing` {@link Maybe}, throws an {@link ImproperUnwrapError}.
   */
  public unwrap(): TValue {
    return this._unwrap()
  }

  /**
   * Renders this {@link Maybe} for Node.js's `util.inspect()` and `console.log()`, using the `inspect` function that
   * Node.js passes in.
   *
   * @param _depth The remaining depth, which is also available as {@link options}' `depth`.
   * @param options The options Node.js is inspecting with.
   * @param inspect The `inspect` function Node.js passes in.
   */
  public [customInspectSymbol](_depth?: number, options?: InspectOptions, inspect?: InspectFunction): string {
    return this.#convertToString((value) => {
      return inspectValue(value, options, inspect)
    })
  }
}

class Nothing extends Maybe<never> {
  static #instance: Nothing

  static {
    const instance = new this()
    this.#instance = instance
  }

  public static make(): Nothing {
    return this.#instance
  }

  private constructor() {
    super()
  }

  protected _and(): Maybe<never> {
    return this
  }

  protected _andThen(): Maybe<never> {
    return this
  }

  protected _expect(message: string): never {
    throw new ExpectationError(message)
  }

  protected _filter(): Maybe<never> {
    return this
  }

  protected _getSuccessOr<TError extends NonNullable<unknown>>(error: TError): Result<never, TError> {
    return failure<never, TError>(error)
  }

  protected _inspect(): Maybe<never> {
    return this
  }

  protected _isNothing(): boolean {
    return true
  }

  protected _isNothingOr(): boolean {
    return true
  }

  protected _isSomething(): boolean {
    return false
  }

  protected _isSomethingAnd(): boolean {
    return false
  }

  protected _map(): Maybe<never> {
    return this
  }

  protected _or<TOtherValue>(other: Maybe<TOtherValue>): Maybe<TOtherValue> {
    return other
  }

  protected _toJSON(): NothingJson {
    return { type: 'nothing' }
  }

  protected _unwrap(): never {
    throw new ImproperUnwrapError('Attempted to unwrap a `Nothing` value')
  }
}

class Something<TValue> extends Maybe<TValue> {
  public static make<TValue>(value: TValue): Something<TValue> {
    return new this(value)
  }

  readonly #value: TValue

  private constructor(value: TValue) {
    super()
    this.#value = value
  }

  protected _and<TOtherValue>(other: Maybe<TOtherValue>): Maybe<TOtherValue> {
    return other
  }

  protected _andThen<TOtherValue>(f: (value: TValue) => Maybe<TOtherValue>): Maybe<TOtherValue> {
    const value = f(this.#value)
    invariant(isMaybe(value), '`Maybe#andThen()`: `f` must return a `Maybe`')
    return value
  }

  protected _expect(): TValue {
    return this.#value
  }

  protected _filter(predicate: (value: TValue) => boolean): Maybe<TValue> {
    const isSatisfied = predicate(this.#value)
    invariant(typeof isSatisfied === 'boolean', '`Maybe#filter()`: `predicate` must return a boolean')
    return isSatisfied ?
      this :
      Nothing.make()
  }

  protected _getSuccessOr(): Result<TValue, never> {
    return success<TValue, never>(this.#value)
  }

  protected _inspect(f: (value: TValue) => void): Maybe<TValue> {
    f(this.#value)
    return this
  }

  protected _isNothing(): boolean {
    return false
  }

  protected _isNothingOr(predicate: (value: TValue) => boolean): boolean {
    const isSatisfied = predicate(this.#value)
    invariant(typeof isSatisfied === 'boolean', '`Maybe#isNothingOr()`: `predicate` must return a boolean')
    return isSatisfied
  }

  protected _isSomething(): boolean {
    return true
  }

  protected _isSomethingAnd(predicate: (value: TValue) => boolean): boolean {
    const isSatisfied = predicate(this.#value)
    invariant(typeof isSatisfied === 'boolean', '`Maybe#isSomethingAnd()`: `predicate` must return a boolean')
    return isSatisfied
  }

  protected _map<TNewValue>(f: (value: TValue) => TNewValue): Maybe<TNewValue> {
    const value = f(this.#value)
    return Something.make(value)
  }

  protected _or(): Maybe<TValue> {
    return this
  }

  protected _toJSON(): SomethingJson<TValue> {
    return {
      type: 'something',
      value: this.#value,
    }
  }

  protected _unwrap(): TValue {
    return this.#value
  }
}

/**
 * Checks if the provided {@link value} is a {@link Maybe}, including one made by another copy of this major version
 * of **`eaux`** or in another realm.
 *
 * @param value The value to check.
 */
function isMaybe(value: unknown): value is Maybe<unknown> {
  return hasBrand(value, maybeBrand)
}

/**
 * Returns the `Nothing` {@link Maybe}.
 */
function nothing<TValue = never>(): Maybe<TValue> {
  return Nothing.make()
}

/**
 * Creates and returns a new `Something` {@link Maybe} containing the provided {@link value}.
 *
 * @param value The value to contain in the new `Something` {@link Maybe}.
 */
function something<TValue>(value: TValue): Maybe<TValue> {
  return Something.make(value)
}

export {
  type Maybe as default,
  isMaybe,
  type MaybeJson,
  nothing,
  type NothingJson,
  something,
  type SomethingJson,
}
