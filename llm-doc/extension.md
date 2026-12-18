# nestjs-active-record — Extension

## Extension points

| Class | Member | Use |
|---|---|---|
| `ElasticValidationService` | `protected createError(model, property, value): ValidationError` (`src/elastic-validation.service.ts:68-81`) | another shape of error (a `contexts`, a `children`) |
| `RuleValidator` | `protected label(property): string` (`src/rule-validator.ts:245`) | another label than the property name with its first letter in upper case — the texts of the schema (`model.getPropertyLabel()`), a translation |
| | `protected validateRequired`, `validateString`, `validateEmail`, `validateUrl`, `validateIp`, `validateLength`, `validateRegex`, `validateNumber`, `validateBoolean`, `validateIn` (`:300-455`) | another verdict or message for one rule |
| | `protected isEmpty(value)` (`:227`) | what `skipOnEmpty` skips |
| | `protected typeName(value)`, `incorrectInput(property, value)` | the `… int given.` messages |

A subclass is given to NestJS in place of the class:

```typescript
@Module({
    providers: [
        { provide: RuleValidator, useClass: LabelledRuleValidator },
        ElasticRulesManager,
        ElasticValidationService,
    ],
})
export class CatalogModule {
}
```

The `ElasticValidationService` exported by `ActiveRecordModule` is built with the `RuleValidator` of that module: to have it use the subclass, the application's module provides `ElasticValidationService` itself with its two dependencies, as above, in place of importing `ActiveRecordModule`.

## Translating the messages

The messages are built in English inside each `validate…()` method: translate from `constraints` in the application, or override the methods.

## Not extensible

| Element | Reason |
|---|---|
| a new rule type | `RuleValidator.validate()` dispatches on the eleven `RuleType` of `@blackcube/nodejs-active-record`; another name gives `null` (no violation). A rule the JSON Schema cannot express is validated by the application |
| the module | no option, no `forRoot()`: nothing to configure |
| the patterns of `email`, `url`, `ip` | module constants ported from `yiisoft/validator` (`src/rule-validator.ts:53-110`) |
| the source of the rules | `ElasticRulesManager` of `@blackcube/nodejs-active-record`, from the JSON Schema of the model |
