/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import 'reflect-metadata';
import { type INestApplicationContext, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ActiveRecordModule } from '../src/active-record.module';
import { ElasticValidationService } from '../src/elastic-validation.service';
import { RuleValidator } from '../src/rule-validator';

/**
 * A Nest application that imports the module, as an application does.
 */
@Module({
    imports: [
        ActiveRecordModule,
    ],
})
class TestApplicationModule {
}

/**
 * The module in a real Nest application: the application starts with it.
 */
describe('ActiveRecordModule', () => {
    let application: INestApplicationContext;

    afterEach(async () => {
        await application.close();
    });

    it('is imported by a Nest application that starts', async () => {
        application = await NestFactory.createApplicationContext(TestApplicationModule, { logger: false });

        expect(application.get(ActiveRecordModule)).toBeInstanceOf(ActiveRecordModule);
    });

    it('gives the application the validation service and the rule validator', async () => {
        application = await NestFactory.createApplicationContext(TestApplicationModule, { logger: false });

        expect(application.get(ElasticValidationService)).toBeInstanceOf(ElasticValidationService);
        expect(application.get(RuleValidator)).toBeInstanceOf(RuleValidator);
    });
});
