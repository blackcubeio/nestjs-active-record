/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { Module } from '@nestjs/common';

/**
 * What `@blackcube/active-record` needs of NestJS: the validation of the models with elastic properties. An
 * application imports it where it validates such models.
 *
 * The module does not set the connection of the models: it is the one `@blackcube/active-record` is given
 * (`ConnectionProvider.set()`).
 */
@Module({})
export class ActiveRecordModule {
}
