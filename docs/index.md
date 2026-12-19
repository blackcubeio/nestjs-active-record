# Documentation — @blackcube/nestjs-active-record

The validation of the models of `@blackcube/nodejs-active-record` in a NestJS application. The elastic properties of a
model are validated against the rules of its JSON Schema, and the errors come back by property, as `ValidationError` of
`class-validator`. A value is valid here when it is valid for `yiisoft/validator` in the PHP, and the message is the
same.

## What this package gives you

```
  Product (AbstractElasticActiveRecord), schema { sku: string 3..20, required; price: number ≥ 0 }
  sku = 'AB', price = -10
        │
        ▼  ElasticValidationService.validate(product)
  ElasticRulesManager (@blackcube/nodejs-active-record): the rules of the schema
  RuleValidator: each rule on each value, as yiisoft/validator decides
        │
        ▼
  [
      ValidationError { property: 'sku',   constraints: { isLength: 'Sku must contain at least 3 characters.' } },
      ValidationError { property: 'price', constraints: { min: 'Price must be no less than 0.' } },
  ]
```

## Contents

| File | Topic |
|---|---|
| [installation.md](installation.md) | Install, import the module, the connection, the tests |
| [validation.md](validation.md) | Validating a model, the errors, the rules and their messages, one rule alone |

## When to use what

| You want to… | Use |
|---|---|
| Validate the elastic properties of a model before saving it | `ElasticValidationService.validate(model)` |
| Validate one value against one rule, outside a model | `RuleValidator.validate(property, rule, value)` |
| Read the rules of a model without validating | `new ElasticRulesManager().getRules(model)`, from `@blackcube/nodejs-active-record` |
| Turn the errors into a `400` answer | the application's own handling of `ValidationError[]`, as for `ValidationPipe` |

## Conventions

- **The verdict and the message of `yiisoft/validator`, the constraint names of `class-validator`.** `isNotEmpty`,
  `isLength`, `min`… name the rule a value does not hold; what holds and what the message says are the PHP's.
- **The elastic properties only.** The columns of the model are validated by the application.
- **The service decides nothing.** It gives the errors; saving or not, the HTTP status and the translation of the
  messages belong to the application.
- **No configuration.** The module has no option and no `forRoot()`; the connection of the models is the one
  `@blackcube/nodejs-active-record` is given.
