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
import { hasBrand } from './utilities/brand'
import ImproperUnwrapError from './error/improper-unwrap'
import type { InspectFunction } from './utilities/inspect'
import type { InspectOptions } from './utilities/inspect'
import { inspectValue } from './utilities/inspect'
import invariant from './utilities/invariant'
import isContainableError from './utilities/is-containable-error'
import type Maybe from './maybe'
import { nothing } from './maybe'
import { something } from './maybe'
import UnreachableCodeError from './error/unreachable-code'

/**
 * The JSON form of a `Failure` {@link Result}.
 */
interface FailureJson<TError> {
  readonly error: TError
  readonly type: 'failure'
}

/**
 * The JSON form of a `Success` {@link Result}.
 */
interface SuccessJson<TValue> {
  readonly type: 'success'
  readonly value: TValue
}

/**
 * The JSON form of a {@link Result}, as returned by {@link Result.toJSON}.
 */
type ResultJson<TValue, TError> =
  FailureJson<TError> | SuccessJson<TValue>

const resultBrand = (() => {
  return createBrand('Result')
})()

/**
 * A robust abstraction for handling operations that can either succeed or fail.
 */
abstract class Result<TValue, TError extends NonNullable<unknown>> {
  protected constructor() { }

  protected get [resultBrand](): true {
    return true
  }

  #convertToString(toStringFunction: (value: unknown) => string): string {
    if (this.isSuccess()) {
      const value = this.unwrap()
      const valueString = toStringFunction(value)
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n')
        .trimStart()
      return `
Result{
  Success{
    value: ${valueString},
  }
}
        `.trim()
    } else if (this.isFailure()) {
      const error = this.unwrapFailure()
      const errorString = toStringFunction(error)
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n')
        .trimStart()
      return `
Result{
  Failure{
    error: ${errorString},
  }
}
        `.trim()
    } else {
      throw new UnreachableCodeError('Reached an unreachable code path')
    }
  }

  protected abstract _and<TOtherValue, TOtherError extends NonNullable<unknown>>(
    other: Result<TOtherValue, TOtherError>,
  ): Result<TOtherValue, TError | TOtherError>

  protected abstract _andThen<TOtherValue, TOtherError extends NonNullable<unknown>>(
    f: (value: TValue) => Result<TOtherValue, TOtherError>,
  ): Result<TOtherValue, TError | TOtherError>

  protected abstract _expect(message: string): TValue

  protected abstract _expectFailure(message: string): TError

  protected abstract _getFailure(): Maybe<TError>

  protected abstract _getSuccess(): Maybe<TValue>

  protected abstract _inspect(f: (value: TValue) => void): Result<TValue, TError>

  protected abstract _inspectFailure(f: (error: TError) => void): Result<TValue, TError>

  protected abstract _isFailure(): boolean

  protected abstract _isFailureAnd(predicate: (error: TError) => boolean): boolean

  protected abstract _isSuccess(): boolean

  protected abstract _isSuccessAnd(predicate: (value: TValue) => boolean): boolean

  protected abstract _map<TNewValue>(f: (value: TValue) => TNewValue): Result<TNewValue, TError>

  protected abstract _mapFailure<TNewError extends NonNullable<unknown>>(
    f: (error: TError) => TNewError,
  ): Result<TValue, TNewError>

  protected abstract _or<TOtherError extends NonNullable<unknown>, TOtherValue>(
    other: Result<TOtherValue, TOtherError>,
  ): Result<TValue | TOtherValue, TOtherError>

  protected abstract _toJSON(): ResultJson<TValue, TError>

  protected abstract _unwrap(): TValue

  protected abstract _unwrapFailure(): TError

  /**
   * If this is a `Success` {@link Result}, returns {@link other}.
   * If this is a `Failure` {@link Result}, returns this {@link Result}.
   *
   * @param other The {@link Result} to return if this is a `Success` {@link Result}.
   */
  public and<TOtherValue, TOtherError extends NonNullable<unknown> = TError>(
    other: Result<TOtherValue, TOtherError>,
  ): Result<TOtherValue, TError | TOtherError> {
    invariant(isResult(other), '`Result#and()`: `other` must be a `Result`')
    return this._and(other)
  }

  /**
   * If this is a `Success` {@link Result}, returns the result of applying {@link f} to the contained value.
   * If this is a `Failure` {@link Result}, returns this {@link Result}.
   *
   * @param f The function to apply to the contained value.
   */
  public andThen<TOtherValue, TOtherError extends NonNullable<unknown> = TError>(
    f: (value: TValue) => Result<TOtherValue, TOtherError>,
  ): Result<TOtherValue, TError | TOtherError> {
    invariant(typeof f === 'function', '`Result#andThen()`: `f` must be a function')
    return this._andThen(f)
  }

  /**
   * If this is a `Success` {@link Result}, returns the contained value.
   * If this is a `Failure` {@link Result}, throws an {@link ExpectationError} with the provided {@link message}.
   *
   * @param message The message to include in the {@link ExpectationError}.
   */
  public expect(message: string): TValue {
    invariant(typeof message === 'string', '`Result#expect()`: `message` must be a string')
    return this._expect(message)
  }

  /**
   * If this is a `Success` {@link Result}, throws an {@link ExpectationError} with the provided {@link message}.
   * If this is a `Failure` {@link Result}, returns the contained error.
   *
   * @param message The message to include in the {@link ExpectationError}.
   */
  public expectFailure(message: string): TError {
    invariant(typeof message === 'string', '`Result#expectFailure()`: `message` must be a string')
    return this._expectFailure(message)
  }

  /**
   * If this is a `Success` {@link Result}, returns a `Nothing` {@link Maybe}.
   * If this is a `Failure` {@link Result}, returns a `Something` {@link Maybe} containing the contained error.
   */
  public getFailure(): Maybe<TError> {
    return this._getFailure()
  }

  /**
   * If this is a `Success` {@link Result}, returns a `Something` {@link Maybe} containing the contained value.
   * If this is a `Failure` {@link Result}, returns a `Nothing` {@link Maybe}.
   */
  public getSuccess(): Maybe<TValue> {
    return this._getSuccess()
  }

  /**
   * If this is a `Success` {@link Result}, applies {@link f} to the contained value and returns this {@link Result}.
   * If this is a `Failure` {@link Result}, returns this {@link Result}.
   *
   * @param f The function to apply to the contained value.
   */
  public inspect(f: (value: TValue) => void): Result<TValue, TError> {
    invariant(typeof f === 'function', '`Result#inspect()`: `f` must be a function')
    return this._inspect(f)
  }

  /**
   * If this is a `Success` {@link Result}, returns this {@link Result}.
   * If this is a `Failure` {@link Result}, applies {@link f} to the contained error and returns this {@link Result}.
   *
   * @param f The function to apply to the contained error.
   */
  public inspectFailure(f: (error: TError) => void): Result<TValue, TError> {
    invariant(typeof f === 'function', '`Result#inspectFailure()`: `f` must be a function')
    return this._inspectFailure(f)
  }

  /**
   * If this is a `Success` {@link Result}, returns `false`.
   * If this is a `Failure` {@link Result}, returns `true`.
   */
  public isFailure(): boolean {
    return this._isFailure()
  }

  /**
   * If this is a `Success` {@link Result}, returns `false`.
   * If this is a `Failure` {@link Result}, returns the result of applying {@link predicate} to the contained error.
   *
   * @param predicate The predicate to apply to the contained error.
   */
  public isFailureAnd(predicate: (error: TError) => boolean): boolean {
    invariant(typeof predicate === 'function', '`Result#isFailureAnd()`: `predicate` must be a function')
    return this._isFailureAnd(predicate)
  }

  /**
   * If this is a `Success` {@link Result}, returns `true`.
   * If this is a `Failure` {@link Result}, returns `false`.
   */
  public isSuccess(): boolean {
    return this._isSuccess()
  }

  /**
   * If this is a `Success` {@link Result}, returns the result of applying {@link predicate} to the contained value.
   * If this is a `Failure` {@link Result}, returns `false`.
   *
   * @param predicate The predicate to apply to the contained value.
   */
  public isSuccessAnd(predicate: (value: TValue) => boolean): boolean {
    invariant(typeof predicate === 'function', '`Result#isSuccessAnd()`: `predicate` must be a function')
    return this._isSuccessAnd(predicate)
  }

  /**
   * If this is a `Success` {@link Result}, returns a `Success` {@link Result} containing the result of applying
   * {@link f} to the contained value.
   * If this is a `Failure` {@link Result}, returns this {@link Result}.
   *
   * @param f The function to apply to the contained value.
   */
  public map<TNewValue>(f: (value: TValue) => TNewValue): Result<TNewValue, TError> {
    invariant(typeof f === 'function', '`Result#map()`: `f` must be a function')
    return this._map(f)
  }

  /**
   * If this is a `Success` {@link Result}, returns this {@link Result}.
   * If this is a `Failure` {@link Result}, returns a `Failure` {@link Result} containing the result of applying
   * {@link f} to the contained error.
   *
   * @param f The function to apply to the contained error.
   */
  public mapFailure<TNewError extends NonNullable<unknown>>(
    f: (error: TError) => TNewError,
  ): Result<TValue, TNewError> {
    invariant(typeof f === 'function', '`Result#mapFailure()`: `f` must be a function')
    return this._mapFailure(f)
  }

  /**
   * If this is a `Success` {@link Result}, returns this {@link Result}.
   * If this is a `Failure` {@link Result}, returns {@link other}.
   *
   * @param other The {@link Result} to return if this is a `Failure` {@link Result}.
   */
  public or<TOtherError extends NonNullable<unknown>, TOtherValue = TValue>(
    other: Result<TOtherValue, TOtherError>,
  ): Result<TValue | TOtherValue, TOtherError> {
    invariant(isResult(other), '`Result#or()`: `other` must be a `Result`')
    return this._or(other)
  }

  /**
   * Returns the JSON form of this {@link Result}, which {@link JSON.stringify} uses.
   * If this is a `Success` {@link Result}, returns `{ type: 'success', value }`.
   * If this is a `Failure` {@link Result}, returns `{ type: 'failure', error }`.
   */
  public toJSON(): ResultJson<TValue, TError> {
    return this._toJSON()
  }

  /**
   * Returns a readable rendering of this {@link Result}, using {@link String} for the contained value or error.
   */
  public toString(): string {
    return this.#convertToString((value) => `${value}`)
  }

  /**
   * If this is a `Success` {@link Result}, returns the contained value.
   * If this is a `Failure` {@link Result}, throws an {@link ImproperUnwrapError}.
   */
  public unwrap(): TValue {
    return this._unwrap()
  }

  /**
   * If this is a `Success` {@link Result}, throws an {@link ImproperUnwrapError}.
   * If this is a `Failure` {@link Result}, returns the contained error.
   */
  public unwrapFailure(): TError {
    return this._unwrapFailure()
  }

  /**
   * Renders this {@link Result} for Node.js's `util.inspect()` and `console.log()`, using the `inspect` function that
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

class Failure<TError extends NonNullable<unknown>> extends Result<never, TError> {
  public static make<TError extends NonNullable<unknown>>(error: TError): Failure<TError> {
    return new this(error)
  }

  readonly #error: TError

  private constructor(error: TError) {
    super()
    this.#error = error
  }

  protected _and(): Result<never, TError> {
    return this
  }

  protected _andThen(): Result<never, TError> {
    return this
  }

  protected _expect(message: string): never {
    throw new ExpectationError(message)
  }

  protected _expectFailure(): TError {
    return this.#error
  }

  protected _getFailure(): Maybe<TError> {
    return something(this.#error)
  }

  protected _getSuccess(): Maybe<never> {
    return nothing()
  }

  protected _inspect(): Result<never, TError> {
    return this
  }

  protected _inspectFailure(f: (error: TError) => void): Result<never, TError> {
    f(this.#error)
    return this
  }

  protected _isFailure(): boolean {
    return true
  }

  protected _isFailureAnd(predicate: (error: TError) => boolean): boolean {
    const isSatisfied = predicate(this.#error)
    invariant(typeof isSatisfied === 'boolean', '`Result#isFailureAnd()`: `predicate` must return a boolean')
    return isSatisfied
  }

  protected _isSuccess(): boolean {
    return false
  }

  protected _isSuccessAnd(): boolean {
    return false
  }

  protected _map(): Result<never, TError> {
    return this
  }

  protected _mapFailure<TNewError extends NonNullable<unknown>>(
    f: (error: TError) => TNewError,
  ): Result<never, TNewError> {
    const error = f(this.#error)
    invariant(isContainableError(error), '`Result#mapFailure()`: `f` must not return `null` or `undefined`')
    return Failure.make(error)
  }

  protected _or<TOtherError extends NonNullable<unknown>, TOtherValue>(
    other: Result<TOtherValue, TOtherError>,
  ): Result<TOtherValue, TOtherError> {
    return other
  }

  protected _toJSON(): FailureJson<TError> {
    return {
      error: this.#error,
      type: 'failure',
    }
  }

  protected _unwrap(): never {
    throw new ImproperUnwrapError('Attempted to unwrap a `Failure` value')
  }

  protected _unwrapFailure(): TError {
    return this.#error
  }
}

class Success<TValue> extends Result<TValue, never> {
  public static make<TValue>(value: TValue): Success<TValue> {
    return new this(value)
  }

  readonly #value: TValue

  private constructor(value: TValue) {
    super()
    this.#value = value
  }

  protected _and<TOtherValue, TOtherError extends NonNullable<unknown>>(
    other: Result<TOtherValue, TOtherError>,
  ): Result<TOtherValue, TOtherError> {
    return other
  }

  protected _andThen<TOtherValue, TOtherError extends NonNullable<unknown>>(
    f: (value: TValue) => Result<TOtherValue, TOtherError>,
  ): Result<TOtherValue, TOtherError> {
    const value = f(this.#value)
    invariant(isResult(value), '`Result#andThen()`: `f` must return a `Result`')
    return value
  }

  protected _expect(): TValue {
    return this.#value
  }

  protected _expectFailure(message: string): never {
    throw new ExpectationError(message)
  }

  protected _getFailure(): Maybe<never> {
    return nothing()
  }

  protected _getSuccess(): Maybe<TValue> {
    return something(this.#value)
  }

  protected _inspect(f: (value: TValue) => void): Result<TValue, never> {
    f(this.#value)
    return this
  }

  protected _inspectFailure(): Result<TValue, never> {
    return this
  }

  protected _isFailure(): boolean {
    return false
  }

  protected _isFailureAnd(): boolean {
    return false
  }

  protected _isSuccess(): boolean {
    return true
  }

  protected _isSuccessAnd(predicate: (value: TValue) => boolean): boolean {
    const isSatisfied = predicate(this.#value)
    invariant(typeof isSatisfied === 'boolean', '`Result#isSuccessAnd()`: `predicate` must return a boolean')
    return isSatisfied
  }

  protected _map<TNewValue>(f: (value: TValue) => TNewValue): Result<TNewValue, never> {
    const value = f(this.#value)
    return Success.make(value)
  }

  protected _mapFailure(): Result<TValue, never> {
    return this
  }

  protected _or(): Result<TValue, never> {
    return this
  }

  protected _toJSON(): SuccessJson<TValue> {
    return {
      type: 'success',
      value: this.#value,
    }
  }

  protected _unwrap(): TValue {
    return this.#value
  }

  protected _unwrapFailure(): never {
    throw new ImproperUnwrapError('Attempted to unwrap a `Success` value')
  }
}

/**
 * Checks if the provided {@link value} is a {@link Result}, including one made by another copy of this major version
 * of **`eaux`** or in another realm.
 *
 * @param value The value to check.
 */
function isResult(value: unknown): value is Result<unknown, NonNullable<unknown>> {
  return hasBrand(value, resultBrand)
}

/**
 * Creates and returns a new `Failure` {@link Result} containing the provided {@link error}.
 *
 * @param error The error to contain in the new `Failure` {@link Result}. It must not be `null` or `undefined`.
 */
function failure<TValue = never, TError extends NonNullable<unknown> = NonNullable<unknown>>(
  error: TError,
): Result<TValue, TError> {
  invariant(isContainableError(error), '`failure()`: `error` must not be `null` or `undefined`')
  return Failure.make(error)
}

/**
 * Creates and returns a new `Success` {@link Result} containing the provided {@link value}.
 *
 * @param value The value to contain in the new `Success` {@link Result}.
 */
function success<TValue, TError extends NonNullable<unknown> = never>(value: TValue): Result<TValue, TError> {
  return Success.make(value)
}

export {
  type Result as default,
  failure,
  type FailureJson,
  isResult,
  type ResultJson,
  success,
  type SuccessJson,
}
