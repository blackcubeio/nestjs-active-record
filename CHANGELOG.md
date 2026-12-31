# Changelog

All notable changes to this project will be documented in this file.

## [Unreleased]

## [1.0.2] - 2026-12-31

### Changed

- `package.json` declares its keywords: `nestjs`, `active-record`, `validation`, `class-validator`, `blackcube`.
- `@blackcube/active-record`, `@blackcube/php-compat` and `@blackcube/query` are required in `^1.0`.

## [1.0.1] - 2026-12-19

### Fixed

- The dependencies are `@blackcube/active-record` and `@blackcube/php-compat`, the npm names of the pure Node packages.

## [1.0.0] - 2026-12-19

Initial release.

- `ActiveRecordModule`: `ElasticValidationService` and `RuleValidator`, no option.
- `ElasticValidationService.validate(model)`: the elastic properties of a model of `@blackcube/active-record`
  validated against the rules of its JSON Schema, one `ValidationError` of `class-validator` for each property in
  error.
- `RuleValidator.validate(property, rule, value)`: the eleven rules of `@blackcube/active-record` (`required`,
  `string`, `email`, `url`, `ip`, `length`, `regex`, `integer`, `number`, `boolean`, `in`), with the verdict and the
  message of `yiisoft/validator`.
- Peer dependencies: `@nestjs/common`, `class-validator`.
- Documentation: `docs/` for developers, `llm-doc/` for LLMs, shipped in the package.
- Tested against what the PHP gave for the same rules, the same values and the same models, from the measurements of
  `tests/support/fixtures`.
