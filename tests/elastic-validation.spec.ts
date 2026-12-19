/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import 'reflect-metadata';
import { ConnectionProvider, ElasticSchema, ElasticSchemaCache } from '@blackcube/nodejs-active-record';
import type { Connection } from '@blackcube/nodejs-query';
import { type INestApplicationContext, Module } from '@nestjs/common';
import { NestFactory } from '@nestjs/core';
import { ValidationError } from 'class-validator';
import { ActiveRecordModule } from '../src/active-record.module';
import { ElasticValidationService } from '../src/elastic-validation.service';
import { dbDescribe, testConnection } from './support/database-helper';
import { Article, Product, properties, Tag, TestModel } from './support/elastic-models';
import { integrationTable, modelsTable, schemasTable } from './support/elastic-tables';
import { fixture } from './support/fixture-helper';

const SCHEMAS = '{{%nodeNestElasticSchemas}}';

const TEST_MODELS = '{{%nodeNestElasticTestModels}}';

const ARTICLES = '{{%nodeNestElasticArticles}}';

const PRODUCTS = '{{%nodeNestElasticProducts}}';

const TAGS = '{{%nodeNestElasticTags}}';

type ITestModel = Article | Product | Tag | TestModel;

/**
 * A step of a measured case, on its model: its elastic properties are set, it is inserted, read again from the
 * base, updated, or validated — with what the Cest of the PHP asserts of the verdict.
 */
type IStep = ['set', Record<string, unknown>] | ['insert'] | ['load'] | ['update'] | ['validate', boolean];

/**
 * What the validation says of a model: whether it is valid, the elastic values it was given, and the messages of
 * each property in error, in the order of the rules.
 */
interface IVerdict {
    valid: boolean;
    values: Record<string, unknown>;
    errors: Record<string, string[]>;
}

/**
 * A case of a Cest of the PHP that validates a model, with what the PHP gave at each of its validations.
 */
interface IMeasuredCase {
    cest: string;
    name: string;
    model: string;
    schema: string | null;
    steps: IStep[];
    verdicts: Array<IVerdict & { expected: boolean }>;
}

/**
 * A test model of the PHP here: how it is created under a name, read again, and the name of its schema column.
 */
interface IModelKind {
    create(label: string): ITestModel;
    one(id: number | null): Promise<ITestModel>;
    schemaColumn: string;
}

const KINDS: Record<string, IModelKind> = {
    TestModel: {
        create: (label: string): TestModel => {
            const model = new TestModel();

            model.setTitle(label);

            return model;
        },
        one: async (id: number | null): Promise<TestModel> => await TestModel.query().where({ id }).one() as TestModel,
        schemaColumn: 'elasticSchemaId',
    },
    Article: {
        create: (label: string): Article => {
            const model = new Article();

            model.setTitle(label);

            return model;
        },
        one: async (id: number | null): Promise<Article> => await Article.query().where({ id }).one() as Article,
        schemaColumn: 'elasticSchemaId',
    },
    Product: {
        create: (label: string): Product => {
            const model = new Product();

            model.setName(label);

            return model;
        },
        one: async (id: number | null): Promise<Product> => await Product.query().where({ id }).one() as Product,
        schemaColumn: 'sid',
    },
    Tag: {
        create: (label: string): Tag => {
            const model = new Tag();

            model.setName(label);

            return model;
        },
        one: async (id: number | null): Promise<Tag> => await Tag.query().where({ id }).one() as Tag,
        schemaColumn: 'elasticSchemaId',
    },
};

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
 * The validation of a model with elastic properties, on a real database, by the service a Nest application is
 * given.
 *
 * `php-model-verdicts.json` holds what the PHP gave for the cases of its Cests that validate a model or a value —
 * `JsonSchemaRuleMapperCest`, `ElasticRulesManagerCest`, `ArticleElasticCest`, `ProductElasticCest`,
 * `TagElasticCest` — played there on the models of its tests, and for a few models beyond them: without a schema,
 * with every rule. Each case is played again here, step for step, on the same model; a case of
 * `JsonSchemaRuleMapperCest`, which validates a value alone in the PHP, was measured on a model that holds this
 * value. The tables are created again before each case, as the Cests do.
 */
dbDescribe('ElasticValidationService', () => {
    let application: INestApplicationContext;
    let connection: Connection;
    let service: ElasticValidationService;
    let cases: IMeasuredCase[];

    const reset = async (): Promise<void> => {
        const statements = [
            ...[TEST_MODELS, ARTICLES, PRODUCTS, TAGS, SCHEMAS].map((table) => `DROP TABLE IF EXISTS ${table}`),
            schemasTable(SCHEMAS),
            modelsTable(TEST_MODELS),
            integrationTable(ARTICLES, SCHEMAS, ['title', 'elasticSchemaId', '_data']),
            integrationTable(PRODUCTS, SCHEMAS, ['name', 'sid', 'data']),
            integrationTable(TAGS, SCHEMAS, ['name', 'elasticSchemaId', '_extras']),
        ];

        for (const sql of statements) {
            await connection.createCommand(sql).execute();
        }

        connection.getSchema().refresh();
        await TestModel.clearSchemaCache();
    };

    const saved = async (json: string): Promise<number> => {
        const schema = new ElasticSchema();

        schema.setName('measure');
        schema.setSchema(json);
        await schema.save();

        return schema.getId() as number;
    };

    const verdict = async (model: ITestModel): Promise<IVerdict> => {
        const errors = await service.validate(model);

        return {
            valid: errors.length === 0,
            values: model.getElasticValues(),
            errors: Object.fromEntries(errors.map((error) => [error.property, Object.values(error.constraints ?? {})])),
        };
    };

    const replayed = async (measured: IMeasuredCase): Promise<IVerdict[]> => {
        const kind = KINDS[measured.model];
        const verdicts: IVerdict[] = [];
        let model = kind.create(measured.name);

        await reset();

        if (measured.schema !== null) {
            const schemaId = await saved(measured.schema);

            await ElasticSchemaCache.preloadAllSchemas();
            properties(model)[kind.schemaColumn] = schemaId;
        }

        for (const step of measured.steps) {
            if (step[0] === 'set') {
                for (const [property, value] of Object.entries(step[1])) {
                    properties(model)[property] = value;
                }
            } else if (step[0] === 'insert') {
                await model.insert();
            } else if (step[0] === 'update') {
                await model.update();
            } else if (step[0] === 'load') {
                model = await kind.one(model.getId());
            } else {
                verdicts.push(await verdict(model));
            }
        }

        return verdicts;
    };

    beforeAll(async () => {
        connection = testConnection();
        ConnectionProvider.set(connection);
        ElasticSchema.table = SCHEMAS;
        TestModel.table = TEST_MODELS;
        Article.table = ARTICLES;
        Product.table = PRODUCTS;
        Tag.table = TAGS;
        application = await NestFactory.createApplicationContext(TestApplicationModule, { logger: false });
        service = application.get(ElasticValidationService);
        cases = await fixture<IMeasuredCase[]>('php-model-verdicts.json');
    });

    afterAll(async () => {
        for (const table of [TEST_MODELS, ARTICLES, PRODUCTS, TAGS, SCHEMAS]) {
            await connection.createCommand(`DROP TABLE IF EXISTS ${table}`).execute();
        }

        ConnectionProvider.clear();
        await connection.close();
        await application.close();
    });

    it.each([
        ['JsonSchemaRuleMapperCest', 26, 28],
        ['ElasticRulesManagerCest', 4, 4],
        ['ArticleElasticCest', 3, 3],
        ['ProductElasticCest', 4, 4],
        ['TagElasticCest', 6, 16],
        ['Measure', 5, 9],
    ])('says of the models of %s what the PHP says of them', async (cest, caseCount, verdictCount) => {
        const measured = cases.filter((item) => item.cest === cest);
        const given: Record<string, IVerdict[]> = {};
        const expected: Record<string, IVerdict[]> = {};

        for (const item of measured) {
            given[item.name] = await replayed(item);
            expected[item.name] = item.verdicts.map((measure) => ({ valid: measure.valid, values: measure.values, errors: measure.errors }));
        }

        expect(measured).toHaveLength(caseCount);
        expect(measured.flatMap((item) => item.verdicts)).toHaveLength(verdictCount);
        expect(measured.flatMap((item) => item.verdicts).filter((measure) => measure.valid !== measure.expected)).toEqual([]);
        expect(given).toEqual(expected);
    }, 120000);

    it('gives one error for each property in error, with the model, the value and a constraint for each rule', async () => {
        await reset();
        const schemaId = await saved(JSON.stringify({
            type: 'object',
            properties: {
                label: { type: 'string', minLength: 3, pattern: '^[a-z]+$' },
                age: { type: 'integer', maximum: 10 },
                free: { type: 'string' },
                code: { type: 'string', minLength: 2 },
            },
            required: ['code'],
        }));
        await ElasticSchemaCache.preloadAllSchemas();
        const model = KINDS.TestModel.create('Several errors');

        properties(model).elasticSchemaId = schemaId;
        properties(model).label = 'A!';
        properties(model).age = 11;

        const errors = await service.validate(model);

        expect(errors.every((error) => error instanceof ValidationError)).toBe(true);
        expect(errors.every((error) => error.target === model)).toBe(true);
        expect(errors.map((error) => error.children)).toEqual([[], [], []]);
        expect(errors.map((error) => [error.property, error.value])).toEqual([['label', 'A!'], ['age', 11], ['code', null]]);
        expect(errors.map((error) => Object.entries(error.constraints ?? {}))).toEqual([
            [
                ['isLength', 'Label must contain at least 3 characters.'],
                ['matches', 'Label is invalid.'],
            ],
            [
                ['max', 'Age must be no greater than 10.'],
            ],
            [
                ['isNotEmpty', 'Code cannot be blank.'],
                ['isString', 'Code must be a string.'],
                ['isLength', 'Code must be a string. null given.'],
            ],
        ]);
    });

    it('gives the errors the README shows', async () => {
        await reset();
        const schemaId = await saved(JSON.stringify({
            type: 'object',
            properties: {
                sku: { type: 'string', minLength: 3, maxLength: 20 },
                price: { type: 'number', minimum: 0 },
            },
            required: ['sku'],
        }));
        await ElasticSchemaCache.preloadAllSchemas();
        const product = KINDS.Product.create('README');

        properties(product).sid = schemaId;
        properties(product).sku = 'AB';
        properties(product).price = -10;

        const errors = await service.validate(product);

        expect(errors.map((error) => [error.target === product, error.property, error.value, error.constraints])).toEqual([
            [true, 'sku', 'AB', { isLength: 'Sku must contain at least 3 characters.' }],
            [true, 'price', -10, { min: 'Price must be no less than 0.' }],
        ]);

        properties(product).sku = null;

        expect((await service.validate(product))[0].constraints).toEqual({
            isNotEmpty: 'Sku cannot be blank.',
            isString: 'Sku must be a string.',
            isLength: 'Sku must be a string. null given.',
        });
    });

    it('gives an empty list for a model that holds every rule, and for a model without a schema', async () => {
        await reset();
        const schemaId = await saved('{"type": "object", "properties": {"color": {"type": "string", "pattern": "^#[0-9a-fA-F]{6}$"}}, "required": ["color"]}');
        await ElasticSchemaCache.preloadAllSchemas();
        const tag = KINDS.Tag.create('Valid');
        const bare = KINDS.TestModel.create('Without a schema');

        properties(tag).elasticSchemaId = schemaId;
        properties(tag).color = '#abc123';

        expect(await service.validate(tag)).toEqual([]);
        expect(await service.validate(bare)).toEqual([]);
    });

    it('reads the schemas itself for a model whose table was not read yet', async () => {
        await reset();
        const schemaId = await saved('{"type": "object", "properties": {"color": {"type": "string", "pattern": "^#[0-9a-fA-F]{6}$"}}, "required": ["color"]}');
        const tag = KINDS.Tag.create('Not read yet');

        properties(tag).elasticSchemaId = schemaId;

        const errors = await service.validate(tag);

        expect(errors.map((error) => [error.property, Object.keys(error.constraints ?? {})])).toEqual([['color', ['isNotEmpty', 'isString', 'matches']]]);
    });
});
