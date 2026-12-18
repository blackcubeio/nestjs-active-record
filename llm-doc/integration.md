# nestjs-active-record — Integration

## Split

- Package: `ActiveRecordModule` and its two services.
- Caller: sets the connection of the models (`ConnectionProvider.set()` of `@blackcube/nodejs-active-record`), imports the module where it validates elastic models, decides what the errors become.

## Installation

```bash
npm install @blackcube/nestjs-active-record @blackcube/nodejs-active-record @blackcube/nodejs-query
```

`@nestjs/common` and `@nestjs/core` are peer dependencies. `class-validator` comes with the package; only its `ValidationError` class is used.

## Module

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

- No `forRoot()`, no option, not global: import it in each module that injects `ElasticValidationService` or `RuleValidator` (`src/active-record.module.ts:19-31`).
- `ElasticRulesManager` is provided inside the module and not exported: take the rules themselves from `@blackcube/nodejs-active-record` (`new ElasticRulesManager().getRules(model)`).

## Connection

The module creates no connection. Before the first validation:

```typescript
ConnectionProvider.set(new Connection({ url, tablePrefix }));
```

`validate()` reads the table schema of the model through that connection (kept an hour by the connection) and the elastic schemas (kept an hour by `ElasticSchemaCache`).

## From the errors to an HTTP answer

`validate()` returns `ValidationError[]`, the type NestJS' `ValidationPipe` works with: an application that already turns `ValidationError[]` into a `400` answer gives it this list.

## Build and tests

| Script | Does |
|---|---|
| `npm run build` | `dist/index.cjs`, `dist/index.es.js`, `dist/types/` |
| `npm test` | Jest in ES-module mode |

- 3 spec files, 27 tests on 2026-12-08.
- Fixtures (`tests/support/fixtures/`): `php-rule-verdicts.json` (what `yiisoft/validator` answered for the same rules and values), `php-model-verdicts.json` (the same for whole models). A fixture is a measurement: never edit one to make a test pass.
- The cases that validate a model read and write a database: `DB_URL` and `DB_TABLE_PREFIX`, in `.env` or in the environment. They create and drop tables of their own, named `nodeNest…`; without `DB_URL` they are skipped.

## Differences of form with PHP

| PHP | Here |
|---|---|
| `ElasticRulesManager::getRules()` gives `yiisoft/validator` rules, applied by its `Validator` | plain rules of `@blackcube/nodejs-active-record`, applied by `RuleValidator` |
| `Result` with errors by property path | `ValidationError[]` of `class-validator` |
| synchronous | `validate()` is a promise |
| the messages of `yiisoft/validator` | the same messages, in English; translating them belongs to the application |
