# @blackcube/nestjs-active-record

The validation of the models of `@blackcube/nodejs-active-record` in a NestJS application: the elastic properties of a
model are validated against the rules of its JSON Schema, and the errors come back by property, as
`ValidationError` of `class-validator`. A value is valid here when it is valid for `yiisoft/validator` in the PHP,
and the message is the same.

## Installation

```bash
npm install @blackcube/nestjs-active-record @blackcube/nodejs-active-record @blackcube/nodejs-query
```

`@nestjs/common` and `@nestjs/core` are peer dependencies.

## Module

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

The module gives `ElasticValidationService` and `RuleValidator`. It does not set the connection of the models: it
is the one `@blackcube/nodejs-active-record` is given (`ConnectionProvider.set()`).

## Validating a model

```typescript
import { Injectable } from '@nestjs/common';
import { ElasticValidationService } from '@blackcube/nestjs-active-record';

@Injectable()
export class ProductService {
    constructor(
        private readonly elasticValidationService: ElasticValidationService,
    ) {
    }

    async save(product: Product): Promise<boolean> {
        const errors = await this.elasticValidationService.validate(product);
        const isValid = errors.length === 0;

        if (isValid === true) {
            await product.save();
        }

        return isValid;
    }
}
```

With the schema `{ sku: { type: 'string', minLength: 3, maxLength: 20 }, price: { type: 'number', minimum: 0 } }`,
`sku` required, a product whose `sku` is `'AB'` and whose `price` is `-10` gives:

```typescript
// [
//     ValidationError { target: product, property: 'sku', value: 'AB', constraints: { isLength: 'Sku must contain at least 3 characters.' } },
//     ValidationError { target: product, property: 'price', value: -10, constraints: { min: 'Price must be no less than 0.' } },
// ]
```

- One `ValidationError` for each property in error, in the order of the schema; `constraints` holds one entry for
  each rule the value does not hold, in the order of the rules. A required property without a value gives
  `{ isNotEmpty: 'Sku cannot be blank.', isString: 'Sku must be a string.', isLength: 'Sku must be a string. null given.' }`.
- A model that holds every rule gives an empty list, and so does a model without a schema.
- The service reads the schemas itself, and decides nothing: the application does what it wants of the errors.
- The messages are in English, the name of the property first, its first letter in upper case; translating them
  belongs to the application.

## Rules

The rules are the ones `@blackcube/nodejs-active-record` builds from the JSON Schema of the model
(`ElasticRulesManager`). A property the schema does not require is validated only when it has a value: `null`, an
empty string and an empty list are skipped.

| JSON Schema | Rule | Constraint | Message |
|---|---|---|---|
| property in `required` | `required` | `isNotEmpty` | `Sku cannot be blank.` |
| `type: string` | `string` | `isString` | `Sku must be a string.` |
| `format: email`, `idn-email` | `email` | `isEmail` | `Email is not a valid email address.` |
| `format: uri`, `url` | `url` | `isUrl` | `Website is not a valid URL.` |
| `format: ipv4`, `ipv6` | `ip` | `isIp` | `Ip must be a valid IP address.`, `Ip must not be an IPv6 address.`, `Ip must not be a subnet.` |
| `minLength`, `maxLength` | `length` | `isLength` | `Sku must contain at least 3 characters.`, `Sku must contain at most 20 characters.`, `Zip must contain exactly 5 characters.` |
| `pattern` | `regex` | `matches` | `Color is invalid.` |
| `type: integer` | `integer` | `isInt` | `Age must be an integer.` |
| `type: number` | `number` | `isNumber` | `Price must be a number.` |
| `minimum` | `integer`, `number` | `min` | `Price must be no less than 0.` |
| `maximum` | `integer`, `number` | `max` | `Rating must be no greater than 5.` |
| `type: boolean` | `boolean` | `isBoolean` | `Active must be either "1" or "0".` |
| `enum` | `in` | `isIn` | `Status is not in the list of acceptable values.` |

The constraints carry the names of `class-validator`; the verdict is the one of `yiisoft/validator`, whose forms
send strings:

- `integer` and `number` take a number written in a string (`'12'`, `' 12 '`, `'+5'`);
- `boolean` takes `true`, `false`, `1`, `0`, `'1'` and `'0'`;
- `in` compares as the `==` of PHP does: `'1'` is in `[1, 2, 3]`;
- `length` counts characters, not bytes;
- `url` takes `http` and `https` only;
- a value of another type than the rule expects gives its own message: `Sku must be a string. int given.`.

## Applying one rule

`RuleValidator` applies one rule to one value, and gives `null` when the value holds it:

```typescript
import { RuleType } from '@blackcube/nodejs-active-record';

ruleValidator.validate('price', { property: 'price', rule: RuleType.INTEGER, min: 1, max: null, skipOnEmpty: true }, 0);
// { constraint: 'min', message: 'Price must be no less than 1.' }
```

## Differences with the PHP packages

- A `pattern` is given as the schema writes it to `RegExp`. The `$` of a pattern of PHP lets a last line feed pass,
  the one of JavaScript does not: `"abc\n"` holds `^[a-z]+$` in the PHP, not here. A pattern JavaScript cannot read
  matches nothing.

## Scripts

```bash
npm run build   # dist/: CommonJS, ES module, declarations
npm test        # what the PHP gave for the same rules, the same values and the same models
```

The cases that validate a model read and write a database: `DB_URL` (`mysql://login:password@host:port/databaseName`)
and `DB_TABLE_PREFIX`, in a `.env` file or in the environment. They create and drop tables of their own, named
`nodeNest...`. Without `DB_URL` they are skipped.

The values measured in PHP are in `tests/support/fixtures`.

## License

BSD-3-Clause. See [LICENSE.md](LICENSE.md).

## Author

Philippe Gaultier <philippe@blackcube.io>
