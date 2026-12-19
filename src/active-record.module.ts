/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { ElasticRulesManager } from '@blackcube/nodejs-active-record';
import { Module } from '@nestjs/common';
import { ElasticValidationService } from './elastic-validation.service';
import { RuleValidator } from './rule-validator';

/**
 * What `@blackcube/nodejs-active-record` needs of NestJS: the validation of the models with elastic properties. An
 * application imports it where it validates such models, and is given `ElasticValidationService`.
 *
 * The module does not set the connection of the models: it is the one `@blackcube/nodejs-active-record` is given
 * (`ConnectionProvider.set()`).
 */
@Module({
    providers: [
        ElasticRulesManager,
        RuleValidator,
        ElasticValidationService,
    ],
    exports: [
        RuleValidator,
        ElasticValidationService,
    ],
})
export class ActiveRecordModule {
}
