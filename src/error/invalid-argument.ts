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
 * Thrown when a function or method receives an argument it cannot use, or when a callback returns a value of the
 * wrong kind. It signals a programming mistake, not an expected failure, so it extends {@link TypeError}.
 */
class InvalidArgumentError extends TypeError {
  public constructor(message: string) {
    super(message)

    this.name = 'InvalidArgumentError'
  }
}

export { InvalidArgumentError as default }
