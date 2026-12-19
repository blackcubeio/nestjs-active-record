/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type AbstractElasticActiveRecord, ElasticRulesManager } from '@blackcube/nodejs-active-record';
import { Injectable, Logger } from '@nestjs/common';
import { ValidationError } from 'class-validator';
import { RuleValidator } from './rule-validator';

/**
 * Validates the elastic properties of a model against the rules of its JSON Schema, as the PHP does with
 * `ElasticRulesManager` and `yiisoft/validator`:
 *
 *     const errors = await elasticValidationService.validate(product);
 *     // [ ValidationError { property: 'sku', value: 'AB', constraints: { isLength: 'Sku must contain at least 3 characters.' } } ]
 *
 * The service gives the errors and decides nothing: a model whose values hold every rule gives an empty list, and
 * so does a model without a schema.
 */
@Injectable()
export class ElasticValidationService {
    private readonly logger = new Logger(ElasticValidationService.name);

    constructor(
        private readonly elasticRulesManager: ElasticRulesManager,
        private readonly ruleValidator: RuleValidator,
    ) {
    }

    /**
     * What the elastic values of a model do not hold of the rules of its schema: one error for each property a rule
     * does not hold for, with one constraint for each of these rules, in the order of the schema.
     *
     * @throws Error what reading the schema of the table of the model throws
     */
    async validate(model: AbstractElasticActiveRecord): Promise<ValidationError[]> {
        const errors = new Map<string, ValidationError>();

        try {
            await model.readTableSchema();
        } catch (error: unknown) {
            const message = error instanceof Error ? error.message : String(error);

            this.logger.error(`reading the schema of ${model.constructor.name} failed: ${message}`);

            throw error;
        }

        const values = model.getElasticValues();

        for (const rule of this.elasticRulesManager.getRules(model)) {
            const value = values[rule.property] ?? null;
            const violation = this.ruleValidator.validate(rule.property, rule, value);

            if (violation !== null) {
                const error = errors.get(rule.property) ?? this.createError(model, rule.property, value);

                error.constraints = { ...error.constraints, [violation.constraint]: violation.message };
                errors.set(rule.property, error);
            }
        }

        return [...errors.values()];
    }

    /**
     * The error of a property, before its first constraint.
     */
    protected createError(model: AbstractElasticActiveRecord, property: string, value: unknown): ValidationError {
        const error = new ValidationError();

        error.target = model;
        error.property = property;
        error.value = value;
        error.constraints = {};
        error.children = [];

        return error;
    }
}
