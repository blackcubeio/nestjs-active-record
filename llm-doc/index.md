# @blackcube/nestjs-active-record — LLM index

**Role:** what `@blackcube/nodejs-active-record` needs of NestJS: the validation of the models with elastic properties. The rules built from the JSON Schema of a model are applied to its elastic values, and the errors come back by property as `ValidationError` of `class-validator`. A value is valid here when it is valid for `yiisoft/validator` in PHP, and the message is the same.

## Package card

| | |
|---|---|
| Package | `@blackcube/nestjs-active-record` |
| Entry | the package root only; ES module and CommonJS; 3 runtime exports (`src/index.ts`) |
| Module | `ActiveRecordModule` (`src/active-record.module.ts`): provides `ElasticRulesManager`, `RuleValidator`, `ElasticValidationService`; exports `RuleValidator`, `ElasticValidationService` |
| Services | `ElasticValidationService` (`validate(model)`), `RuleValidator` (`validate(property, rule, value)`) |
| Types | `IRuleViolation` (`{ constraint, message }`) |
| Errors | none of its own: what reading the table schema throws (`QueryError` family) |
| Requires | `@blackcube/nodejs-active-record` ^1.0.0-beta01, `@blackcube/nodejs-php-compat` ^1.0.0-beta09, `class-validator` ^0.15.1; peers `@nestjs/common` and `@nestjs/core` ^12.1.3 (`package.json`) |
| PHP counterpart | `Elastic\Validator\ElasticRulesManager` applied by `yiisoft/validator` (in the forms of the PHP packages) |
| License | BSD-3-Clause |

## Rules

- The module does not set the connection of the models: `ConnectionProvider.set()` of `@blackcube/nodejs-active-record` is the application's.
- The service gives the errors and decides nothing: saving or not, the HTTP status and the translation of the messages belong to the application.
- A model that holds every rule gives `[]`, and so does a model without a schema.
- The constraints carry `class-validator` names (`isNotEmpty`, `isLength`…); the verdict and the message are those of `yiisoft/validator`, not of `class-validator`. Do not decorate elastic properties with `class-validator` decorators: they are not declared members.
- Only elastic properties are validated. The columns of the model are validated by the application.

## Parts

| File | Content | Read when |
|---|---|---|
| `validation.md` | `ElasticValidationService.validate()`, the shape of the errors, the eleven rules with constraint, verdict and message, `RuleValidator` alone. | before validating a model |
| `integration.md` | Module import, what the application provides, build, tests, fixtures, differences with PHP. | before plugging the package in |
| `extension.md` | Overridable members, what does not extend. | before extending |
