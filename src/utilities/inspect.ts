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

/**
 * The options Node.js passes to a custom inspection method. Only `depth` is read; the rest are passed through.
 */
interface InspectOptions {
  readonly [key: string]: unknown
  readonly depth?: number | null
}

/**
 * The `inspect` function Node.js passes as the third argument to a custom inspection method.
 */
type InspectFunction =
  (value: unknown, options?: InspectOptions) => string

const customSymbol = (() => {
  return Symbol.for('nodejs.util.inspect.custom')
})()

/**
 * Renders a contained value for a custom inspection method.
 *
 * Node.js passes its own `inspect` function to the method, so nothing is imported from `node:util` and the library
 * loads in every runtime. When no `inspect` function is passed, such as in a direct call or a runtime that passes
 * none, the value is rendered with {@link String}.
 *
 * @param value The contained value to render.
 * @param options The options Node.js passed to the custom inspection method.
 * @param inspect The `inspect` function Node.js passed to the custom inspection method.
 */
function inspectValue(
  value: unknown,
  options: InspectOptions | undefined,
  inspect: InspectFunction | undefined,
): string {
  if (typeof inspect !== 'function') {
    return String(value)
  }
  const depth = options?.depth
  if (typeof depth !== 'number') {
    return inspect(value, options)
  }
  return inspect(value, { ...options, depth: depth - 1 })
}

export {
  customSymbol,
  type InspectFunction,
  type InspectOptions,
  inspectValue,
}
