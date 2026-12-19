# Validation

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
- `validate()` reads the table schema and the elastic schemas of the model; what reading them throws is thrown again.

## The rules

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

The constraints carry the names of `class-validator`; the verdict is the one of `yiisoft/validator`, whose forms send
strings:

- `integer` and `number` take a number written in a string (`'12'`, `' 12 '`, `'+5'`);
- `boolean` takes `true`, `false`, `1`, `0`, `'1'` and `'0'`;
- `in` compares as the `==` of PHP does: `'1'` is in `[1, 2, 3]`;
- `length` counts characters, not bytes;
- `url` takes `http` and `https` only;
- a value of another type than the rule expects gives its own message: `Sku must be a string. int given.`.

## The messages

The messages are in English, the name of the property first, its first letter in upper case: `inStock` gives
`InStock cannot be blank.`. Translating them belongs to the application, from `constraints`.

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
- `validate()` is a promise; the PHP validates synchronously.
