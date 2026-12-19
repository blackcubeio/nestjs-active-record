# nestjs-active-record — Validation

Files: `src/elastic-validation.service.ts`, `src/rule-validator.ts`, `src/rule-validator.interfaces.ts`.

## `ElasticValidationService`

```typescript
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

`async validate(model: AbstractElasticActiveRecord): Promise<ValidationError[]>` (`:38-66`):

1. `await model.readTableSchema()` — reads the table schema and the elastic schemas; what it throws is logged (`Logger`) and thrown again.
2. `model.getElasticValues()` — the value of every property of the schema, `null` without one.
3. For each rule of `ElasticRulesManager.getRules(model)`, `RuleValidator.validate(rule.property, rule, value)`.
4. One `ValidationError` for each property in error, in the order of the schema: `target` (the model), `property`, `value`, `children: []`, `constraints` with one entry for each rule the value does not hold, in the order of the rules.

With the schema `{ sku: { type: 'string', minLength: 3, maxLength: 20 }, price: { type: 'number', minimum: 0 } }`, `sku` required, `sku = 'AB'` and `price = -10` (README, played by the tests):

```typescript
// [
//     ValidationError { target: product, property: 'sku', value: 'AB', constraints: { isLength: 'Sku must contain at least 3 characters.' } },
//     ValidationError { target: product, property: 'price', value: -10, constraints: { min: 'Price must be no less than 0.' } },
// ]
```

A required property without a value: `{ isNotEmpty: 'Sku cannot be blank.', isString: 'Sku must be a string.', isLength: 'Sku must be a string. null given.' }`.

Two rules of the same constraint name on one property keep the last message (`:60`): `constraints` is keyed by constraint.

## Rules

The rules are the plain objects of `@blackcube/nodejs-active-record` (`RuleType`, see its `llm-doc/elastic.md`). Every rule but `required` has `skipOnEmpty`: when `true` (the property is not required), `null`, an empty string and an empty list are not validated.

Measured on the build, 2026-12-09 (`new RuleValidator().validate(property, rule, value)`):

| Rule | Value | Violation (`constraint`: `message`) |
|---|---|---|
| `required` | `null`, `''` | `isNotEmpty`: `Sku cannot be blank.` |
| `string` | `12`, `null` (not skipped) | `isString`: `Sku must be a string.` |
| `length` `min: 3` | `'AB'` | `isLength`: `Sku must contain at least 3 characters.` |
| `length` `max: 2` | `'ABC'` | `isLength`: `Sku must contain at most 2 characters.` |
| `length` `exactly: 5` | `'123'` | `isLength`: `Zip must contain exactly 5 characters.` |
| `length` | `null` (not skipped) | `isLength`: `Sku must be a string. null given.` |
| `integer` | `'1.5'` | `isInt`: `Age must be an integer.` |
| `number` `min: 0` | `-10` | `min`: `Price must be no less than 0.` |
| `number` `max: 5` | `6` | `max`: `Rating must be no greater than 5.` |
| `boolean` | `'yes'` | `isBoolean`: `Active must be either "1" or "0".` |
| `in` `values: [1, 2, 3]` | `'4'` | `isIn`: `Status is not in the list of acceptable values.` |
| `email` | `'nope'` | `isEmail`: `Email is not a valid email address.` |
| `url` | `'ftp://a.b'` | `isUrl`: `Website is not a valid URL.` |
| `ip` `version: 4` | `'abc'` | `isIp`: `Ip must be a valid IP address.` |
| `ip` `version: 4` | `'::1'` | `isIp`: `Ip must not be an IPv6 address.` |
| `ip` `version: 4` | `'10.0.0.0/8'` | `isIp`: `Ip must not be a subnet.` |
| `regex` `pattern: '^#[0-9a-f]{6}$'` | `'red'` | `matches`: `Color is invalid.` |
| `regex` with a pattern JavaScript cannot read (`'('`) | any | `matches`: `Color is invalid.` — it matches nothing |
| a rule name outside `RuleType` | any | `null`: no violation |

Verdicts that follow PHP, whose forms send strings:

- `integer` and `number` take a number written in a string: `' 12 '`, `'+5'` hold;
- `boolean` takes `true`, `false`, `1`, `0`, `'1'`, `'0'`;
- `in` compares as the `==` of PHP: `'1'` is in `[1, 2, 3]`;
- `length` counts characters, not bytes;
- `url` takes `http` and `https` only;
- a value of another type than the rule expects has its own message: `Sku must be a string. int given.`

The label is the property name with its first letter in upper case, nothing else: `inStock` → `InStock cannot be blank.` Messages are in English.

## `RuleValidator` alone

`validate(property: string, rule: IRule, value: unknown): IRuleViolation | null` (`src/rule-validator.ts:130`) — one rule, one value, `null` when the value holds it:

```typescript
ruleValidator.validate('price', { property: 'price', rule: RuleType.INTEGER, min: 1, max: null, skipOnEmpty: true }, 0);
// { constraint: 'min', message: 'Price must be no less than 1.' }
```

It is exported by the module: inject it to validate a value that is not on a model.

## Pattern, the one difference of verdict

A `pattern` is given to `RegExp` as the schema writes it. The `$` of PHP lets a last line feed pass, the one of JavaScript does not: `"abc\n"` holds `^[a-z]+$` in PHP, not here.
