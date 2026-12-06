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

import InvalidArgumentError from '../error/invalid-argument'

/**
 * Throws an {@link InvalidArgumentError} with {@link message} unless {@link condition} is `true`.
 *
 * It is self-contained on purpose: borrowing `node:assert` made the library depend on Node, required a top-level
 * `await`, and broke in browser bundles.
 *
 * @param condition The condition that must hold.
 * @param message The message for the error thrown when {@link condition} does not hold.
 */
function invariant(condition: boolean, message: string): asserts condition {
  if (!condition) {
    throw new InvalidArgumentError(message)
  }
}

export { invariant as default }
