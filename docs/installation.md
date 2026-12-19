# Installation

## npm

```bash
npm install @blackcube/nestjs-active-record @blackcube/nodejs-active-record @blackcube/nodejs-query class-validator
```

Peer dependencies: `@nestjs/common` `^12.1.3` and `class-validator` `^0.15.1` — the `ValidationError` the service
returns is the application's. `@blackcube/nodejs-active-record` defines the models, `@blackcube/nodejs-query` gives
their connection.

## Import the module

```typescript
import { Module } from '@nestjs/common';
import { ActiveRecordModule } from '@blackcube/nestjs-active-record';

@Module({
    imports: [
        ActiveRecordModule,
    ],
    providers: [
        ProductService,
    ],
})
export class CatalogModule {
}
```

- The module gives `ElasticValidationService` and `RuleValidator`.
- No `forRoot()`, no option, not global: it is imported in each module that injects one of the two services.

## The connection

The module creates no connection: the models use the one `@blackcube/nodejs-active-record` is given, before the first
validation.

```typescript
import { ConnectionProvider } from '@blackcube/nodejs-active-record';
import { Connection } from '@blackcube/nodejs-query';

ConnectionProvider.set(new Connection({ url: 'mysql://login:password@host:3306/databaseName', tablePrefix: 'app_' }));
```

`validate()` reads the table schema of the model through that connection, and its elastic schemas.

## Scripts

```bash
npm run build   # dist/: CommonJS, ES module, declarations
npm test        # what the PHP gave for the same rules, the same values and the same models
```

## Tests and measurements

The values measured in PHP are in `tests/support/fixtures`:

| Fixture | Measures |
|---|---|
| `php-rule-verdicts.json` | what `yiisoft/validator` answered for the same rules and the same values |
| `php-model-verdicts.json` | the same for whole models |

A fixture is a measurement: it is never edited to make a test pass.

The cases that validate a model read and write a database: `DB_URL` (`mysql://login:password@host:port/databaseName`)
and `DB_TABLE_PREFIX`, in a `.env` file or in the environment. They create and drop tables of their own, named
`nodeNest…`. Without `DB_URL` they are skipped.
