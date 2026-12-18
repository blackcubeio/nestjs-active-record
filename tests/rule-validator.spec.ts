/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { type IRule, JsonSchemaRuleMapper, RuleType } from '@blackcube/nodejs-active-record';
import { RuleValidator } from '../src/rule-validator';
import { fixture } from './support/fixture-helper';

/**
 * What `yiisoft/validator` says of a value for one rule: valid or not, and its messages.
 */
interface IVerdict {
    valid: boolean;
    messages: string[];
}

/**
 * What the PHP gives for a property of a JSON Schema: the rules `JsonSchemaRuleMapper` builds — the short names of
 * their classes — and, for each value of a battery, the verdict of each rule played alone on the property `p`.
 */
interface IMeasuredProperty {
    definition: Record<string, unknown>;
    required: boolean;
    rules: string[];
    cases: Array<{ value: unknown; verdicts: IVerdict[] }>;
}

/**
 * The name of each rule here, by the short name of its class in the PHP.
 */
const RULES: Record<string, RuleType> = {
    BooleanValue: RuleType.BOOLEAN,
    Email: RuleType.EMAIL,
    In: RuleType.IN,
    Integer: RuleType.INTEGER,
    Ip: RuleType.IP,
    Length: RuleType.LENGTH,
    Number: RuleType.NUMBER,
    Regex: RuleType.REGEX,
    Required: RuleType.REQUIRED,
    StringValue: RuleType.STRING,
    Url: RuleType.URL,
};

/**
 * The rules applied to a value, against what `yiisoft/validator` says of the same value for the same rule.
 * `php-rule-verdicts.json` holds what the PHP gave: 36 properties of a JSON Schema passed through the
 * `JsonSchemaRuleMapper` of the PHP, and for each a battery of values. The same properties go through the mapper of
 * `@blackcube/nodejs-active-record` here.
 */
describe('RuleValidator', () => {
    const ruleValidator = new RuleValidator();
    const mapper = new JsonSchemaRuleMapper();
    let measured: Record<string, IMeasuredProperty>;

    const rules = (property: IMeasuredProperty): IRule[] => mapper.map('p', property.definition, property.required === true ? ['p'] : []);

    const gaps = (wanted: RuleType[]): unknown[] => {
        const found: unknown[] = [];

        for (const [name, property] of Object.entries(measured)) {
            rules(property).forEach((rule, position) => {
                if (wanted.includes(rule.rule) === true) {
                    for (const item of property.cases) {
                        const violation = ruleValidator.validate('p', rule, item.value);
                        const given: IVerdict = { valid: violation === null, messages: violation === null ? [] : [violation.message] };

                        if (given.valid !== item.verdicts[position].valid || given.messages.join() !== item.verdicts[position].messages.join()) {
                            found.push({ property: name, rule: rule.rule, value: item.value, php: item.verdicts[position], here: given });
                        }
                    }
                }
            });
        }

        return found;
    };

    const count = (wanted: RuleType[]): number => Object.values(measured)
        .map((property) => rules(property).filter((rule) => wanted.includes(rule.rule) === true).length * property.cases.length)
        .reduce((total, cases) => total + cases, 0);

    beforeAll(async () => {
        measured = await fixture<Record<string, IMeasuredProperty>>('php-rule-verdicts.json');
    });

    it('is given the rules the PHP builds for each measured property', () => {
        const differences = Object.entries(measured)
            .filter(([, property]) => rules(property).map((rule) => rule.rule).join() !== property.rules.map((rule) => RULES[rule]).join())
            .map(([name]) => name);

        expect(Object.keys(measured)).toHaveLength(36);
        expect(differences).toEqual([]);
        expect(count(Object.values(RuleType))).toBe(2942);
    });

    it.each([
        [RuleType.REQUIRED],
        [RuleType.STRING],
        [RuleType.EMAIL],
        [RuleType.URL],
        [RuleType.IP],
        [RuleType.LENGTH],
        [RuleType.INTEGER],
        [RuleType.NUMBER],
        [RuleType.BOOLEAN],
        [RuleType.IN],
    ])('says of every measured value what the PHP says for the rule %s', (rule) => {
        expect(count([rule])).toBeGreaterThan(0);
        expect(gaps([rule])).toEqual([]);
    });

    it('says of every measured value what the PHP says for the rule regex, but for a last line feed', () => {
        // The `$` of a pattern of PHP lets a last line feed pass; the one of JavaScript does not.
        expect(count([RuleType.REGEX])).toBeGreaterThan(0);
        expect(gaps([RuleType.REGEX])).toEqual([
            {
                property: 'pattern',
                rule: RuleType.REGEX,
                value: 'abc\n',
                php: { valid: true, messages: [] },
                here: { valid: false, messages: ['P is invalid.'] },
            },
        ]);
    });

    it('holds a rule that is skipped on an empty value, and applies it to a required property', () => {
        const optional: IRule = { property: 'price', rule: RuleType.INTEGER, min: 1, max: 10, skipOnEmpty: true };
        const required: IRule = { ...optional, skipOnEmpty: false };

        expect(ruleValidator.validate('price', optional, null)).toBeNull();
        expect(ruleValidator.validate('price', optional, '')).toBeNull();
        expect(ruleValidator.validate('price', optional, [])).toBeNull();
        expect(ruleValidator.validate('price', required, '')).toEqual({ constraint: 'isInt', message: 'Price must be an integer.' });
        expect(ruleValidator.validate('price', required, null)).toEqual({ constraint: 'isInt', message: 'The allowed types for price are integer, float and string. null given.' });
    });

    it('names the constraint as class-validator names it', () => {
        const validate = (rule: IRule, value: unknown): string | null => ruleValidator.validate('p', rule, value)?.constraint ?? null;

        expect(validate({ property: 'p', rule: RuleType.REQUIRED }, ' ')).toBe('isNotEmpty');
        expect(validate({ property: 'p', rule: RuleType.STRING, skipOnEmpty: true }, 1)).toBe('isString');
        expect(validate({ property: 'p', rule: RuleType.EMAIL, idn: false, skipOnEmpty: true }, 'a')).toBe('isEmail');
        expect(validate({ property: 'p', rule: RuleType.URL, skipOnEmpty: true }, 'a')).toBe('isUrl');
        expect(validate({ property: 'p', rule: RuleType.IP, version: 4, skipOnEmpty: true }, 'a')).toBe('isIp');
        expect(validate({ property: 'p', rule: RuleType.LENGTH, min: 2, max: null, exactly: null, skipOnEmpty: true }, 'a')).toBe('isLength');
        expect(validate({ property: 'p', rule: RuleType.LENGTH, min: null, max: null, exactly: 2, skipOnEmpty: true }, 'a')).toBe('isLength');
        expect(validate({ property: 'p', rule: RuleType.REGEX, pattern: '^b$', skipOnEmpty: true }, 'a')).toBe('matches');
        expect(validate({ property: 'p', rule: RuleType.INTEGER, min: 1, max: 10, skipOnEmpty: true }, 'a')).toBe('isInt');
        expect(validate({ property: 'p', rule: RuleType.INTEGER, min: 1, max: 10, skipOnEmpty: true }, 0)).toBe('min');
        expect(validate({ property: 'p', rule: RuleType.INTEGER, min: 1, max: 10, skipOnEmpty: true }, 11)).toBe('max');
        expect(validate({ property: 'p', rule: RuleType.NUMBER, min: null, max: null, skipOnEmpty: true }, 'a')).toBe('isNumber');
        expect(validate({ property: 'p', rule: RuleType.BOOLEAN, skipOnEmpty: true }, 'a')).toBe('isBoolean');
        expect(validate({ property: 'p', rule: RuleType.IN, values: ['b'], skipOnEmpty: true }, 'a')).toBe('isIn');
    });

    it('takes a pattern JavaScript cannot read as one nothing matches', () => {
        expect(ruleValidator.validate('p', { property: 'p', rule: RuleType.REGEX, pattern: '(', skipOnEmpty: true }, 'a')).toEqual({ constraint: 'matches', message: 'P is invalid.' });
    });
});
