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

import $packageJson from '../../package.json'

/**
 * Returns the symbol that marks values made by this major version of **`eaux`**.
 *
 * The symbol comes from the global registry, so values made by another copy of the package, or in another realm such
 * as an `iframe` or a worker, are still recognized. The major version is part of the key because copies with different
 * major versions do not share an API.
 *
 * @param name The name of the marked type.
 */
function createBrand(name: string): symbol {
  const majorVersion = $packageJson.version.split('.', 1)[0]
  return Symbol.for(`eaux@${majorVersion}/${name}`)
}

/**
 * Checks if the provided {@link value} is an object marked with the provided {@link brand}.
 *
 * @param value The value to check.
 * @param brand The symbol from {@link createBrand}.
 */
function hasBrand(value: unknown, brand: symbol): boolean {
  if ((typeof value !== 'object') || (value === null)) {
    return false
  }
  return (brand in value)
}

export {
  createBrand,
  hasBrand,
}
