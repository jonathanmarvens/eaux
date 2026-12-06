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

// Stands in for the `mocha` package in the browser bundle. The test files import `suite()` and `test()` from `mocha`,
// while Mocha's browser build defines them as globals once `mocha.setup()` has run.

const suite = (...parameters) => {
  return globalThis.suite(...parameters)
}

const test = (...parameters) => {
  return globalThis.test(...parameters)
}

export {
  suite,
  test,
}
