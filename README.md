# @blackcube/nestjs-active-record

The validation of the models of `@blackcube/nodejs-active-record` in a NestJS application: the elastic properties of a
model are validated against the rules of its JSON Schema, and the errors come back by property, as `ValidationError`
of `class-validator`. A value is valid here when it is valid for `yiisoft/validator` in the PHP, and the message is the
same.

Documentation: [docs/](docs/index.md) for developers, [llm-doc/](llm-doc/index.md) for LLMs — both shipped in the
package.

## Installation

```bash
npm install @blackcube/nestjs-active-record @blackcube/nodejs-active-record @blackcube/nodejs-query class-validator
```

## Usage

```typescript
import { Module } from '@nestjs/common';
import { ActiveRecordModule } from '@blackcube/nestjs-active-record';

@Module({
    imports: [
        ActiveRecordModule,
    ],
})
export class CatalogModule {
}
```

```typescript
const errors = await this.elasticValidationService.validate(product);
// [ ValidationError { property: 'sku', value: 'AB', constraints: { isLength: 'Sku must contain at least 3 characters.' } } ]
```

| Service | Method | |
|---|---|---|
| `ElasticValidationService` | `validate(model)`: the errors of the elastic properties of a model, by property | [docs/validation.md](docs/validation.md) |
| `RuleValidator` | `validate(property, rule, value)`: one rule on one value | [docs/validation.md](docs/validation.md) |

The module does not set the connection of the models: it is the one `@blackcube/nodejs-active-record` is given, see
[docs/installation.md](docs/installation.md).

## Tests

`npm test`: what the PHP gave for the same rules, the same values and the same models, from the measurements of
`tests/support/fixtures`. The cases that validate a model need a database, see
[docs/installation.md](docs/installation.md).

## License

BSD-3-Clause, see [LICENSE.md](LICENSE.md).
