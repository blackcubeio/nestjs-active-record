/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

import { domainToASCII } from 'node:url';
import {
    type IEmailRule,
    type IInRule,
    type IIntegerRule,
    type IIpRule,
    type ILengthRule,
    type INumberRule,
    type IRegexRule,
    type IRule,
    RuleType,
} from '@blackcube/nodejs-active-record';
import {
    isPhpEqual,
    isPhpInteger,
    isPhpIterable,
    isPlainObject,
    PHP_ASCII_SPACE,
    phpCompare,
    phpIterableValues,
    phpNumber,
    phpTrim,
} from '@blackcube/nodejs-php-compat';
import { Injectable } from '@nestjs/common';
import {
    IS_BOOLEAN,
    IS_EMAIL,
    IS_IN,
    IS_INT,
    IS_IP,
    IS_LENGTH,
    IS_NOT_EMPTY,
    IS_NUMBER,
    IS_STRING,
    IS_URL,
    isString,
    matches,
    MATCHES,
    MAX,
    MIN,
} from 'class-validator';
import type { IRuleViolation } from './rule-validator.interfaces';

/**
 * The end of a subject as the `$` of a pattern of PHP takes it: the very end, or a last line feed before it.
 */
const END = '\\n?$';

/**
 * The parts of an email address, as `Yiisoft\Validator\Rule\EmailHandler` cuts it: a name, then the local part and
 * the domain, between `<` and `>` or not.
 */
const EMAIL_PARTS = new RegExp(`^(?<name>(?:"?([^"]*)"?${PHP_ASCII_SPACE})?)(?:${PHP_ASCII_SPACE}+)?((?<open><?)((?<local>[^\\n]+)@(?<domain>[^>]+))(?<close>>?))`);

/**
 * An email address (`Yiisoft\Validator\Rule\Email::$pattern`).
 */
const EMAIL = new RegExp(`^[a-zA-Z0-9!#$%&'*+\\/=?^_\`{|}~-]+(?:\\.[a-zA-Z0-9!#$%&'*+\\/=?^_\`{|}~-]+)*@(?:[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?\\.)+[a-zA-Z0-9](?:[a-zA-Z0-9-]*[a-zA-Z0-9])?${END}`);

/**
 * An email address that could not be cut in parts, when international names are allowed
 * (`Yiisoft\Validator\Rule\Email::$idnEmailPattern`).
 */
const IDN_EMAIL = new RegExp(`^([a-zA-Z0-9._%+-]+)@((\\[\\d{1,3}\\.\\d{1,3}\\.\\d{1,3}\\.)|(([\\w-]+\\.)+))([a-zA-Z]{2,4}|\\d{1,3})(\\]?)${END}`);

/**
 * An HTTP or HTTPS URL (`Yiisoft\Validator\Rule\Url::$pattern`, with its two schemes whatever their case).
 */
const URL = new RegExp(`^(?:[hH][tT][tT][pP]|[hH][tT][tT][pP][sS]):\\/\\/(([a-zA-Z0-9][a-zA-Z0-9_-]*)(\\.[a-zA-Z0-9][a-zA-Z0-9_-]*)+)(?::\\d{1,5})?(?:[?\\/#][^\\n]*${END}|${END})`);

/**
 * An IPv4 address (`Yiisoft\NetworkUtilities\IpHelper::IPV4_PATTERN`).
 */
const IPV4 = '((2(5[0-5]|[0-4]\\d)|1\\d{2}|[1-9]?\\d)\\.){3}(2(5[0-5]|[0-4]\\d)|1\\d{2}|[1-9]?\\d)';

/**
 * An IPv6 address (`Yiisoft\NetworkUtilities\IpHelper::IPV6_PATTERN`).
 */
const IPV6 = `(([0-9a-fA-F]{1,4}:){7,7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:)|fe80:(:[0-9a-fA-F]{0,4}){0,4}%[0-9a-zA-Z]{1,}|::(ffff(:0{1,4}){0,1}:){0,1}((25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])\\.){3,3}(25[0-5]|(2[0-4]|1{0,1}[0-9]){0,1}[0-9])|([0-9a-fA-F]{1,4}:){1,4}:${IPV4})`;

/**
 * The parts of an IP address, as `Yiisoft\Validator\Rule\IpHandler` cuts it: a negation, the address, a subnet.
 */
const IP_PARTS = new RegExp(`^(?<not>!)?(?<ipCidr>(?<ip>(?:${IPV4})|(?:${IPV6}))(?:\\/(?<cidr>-?\\d+))?)${END}`);

/**
 * An integer, and a number (`Yiisoft\Validator\Rule\Integer::$pattern`, `Number::$pattern`).
 */
const INTEGER = new RegExp(`^${PHP_ASCII_SPACE}*[+-]?\\d+${PHP_ASCII_SPACE}*$`);

const NUMBER = new RegExp(`^${PHP_ASCII_SPACE}*[-+]?\\d*\\.?\\d+([eE][-+]?\\d+)?${PHP_ASCII_SPACE}*$`);

/**
 * A label of a name written in ASCII from end to end.
 */
const ASCII = /^[\u0000-\u007f]*$/;

/**
 * The longest label of a domain name, and the longest domain name, in bytes: past them the PHP does not convert an
 * international name.
 */
const LABEL_MAX = 63;

const DOMAIN_MAX = 253;

/**
 * Applies a validation rule of `@blackcube/nodejs-active-record` to a value, and says what `yiisoft/validator` says of it
 * in the PHP: the same verdict, the same message. The constraint is named as `class-validator` names it.
 *
 *     ruleValidator.validate('price', { property: 'price', rule: RuleType.INTEGER, min: 1, max: null, skipOnEmpty: true }, 0);
 *     // { constraint: 'min', message: 'Price must be no less than 1.' }
 *
 * The verdict is the one of the PHP, whose forms send strings: `'12'` is an integer, `'1'` and `'0'` are booleans,
 * `'1'` is in the list `[1, 2, 3]`.
 */
@Injectable()
export class RuleValidator {
    /**
     * What a value does not hold of a rule, `null` when it holds it. A rule that is skipped on an empty value —
     * `null`, an empty string, an empty list — holds for it.
     *
     * @param property the name of the property the value is the one of: it is in the message
     */
    validate(property: string, rule: IRule, value: unknown): IRuleViolation | null {
        let violation: IRuleViolation | null = null;

        if (rule.rule === RuleType.REQUIRED) {
            violation = this.validateRequired(property, value);
        } else if (rule.skipOnEmpty === false || this.isEmpty(value) === false) {
            switch (rule.rule) {
                case RuleType.STRING:
                    violation = this.validateString(property, value);
                    break;
                case RuleType.EMAIL:
                    violation = this.validateEmail(property, rule, value);
                    break;
                case RuleType.URL:
                    violation = this.validateUrl(property, value);
                    break;
                case RuleType.IP:
                    violation = this.validateIp(property, rule, value);
                    break;
                case RuleType.LENGTH:
                    violation = this.validateLength(property, rule, value);
                    break;
                case RuleType.REGEX:
                    violation = this.validateRegex(property, rule, value);
                    break;
                case RuleType.INTEGER:
                case RuleType.NUMBER:
                    violation = this.validateNumber(property, rule, value);
                    break;
                case RuleType.BOOLEAN:
                    violation = this.validateBoolean(property, value);
                    break;
                case RuleType.IN:
                    violation = this.validateIn(property, rule, value);
                    break;
            }
        }

        return violation;
    }

    /**
     * An international name in ASCII, as `idn_to_ascii()` gives it, label after label: a label written in ASCII is
     * kept, in lower case; any other is converted. `null` where the PHP gives `false`: a label it cannot convert,
     * an empty label, a label or a name that is too long, a label that starts or ends with a hyphen.
     */
    protected idnToAscii(name: string): string | null {
        const labels = name.split('.').map((label) => (ASCII.test(label) === true ? label.toLowerCase() : domainToASCII(label)));
        const ascii = labels.join('.');
        const isRefused = Buffer.byteLength(ascii) > DOMAIN_MAX
            || labels.some((label) => label === '' || Buffer.byteLength(label) > LABEL_MAX || label.startsWith('-') === true || label.endsWith('-') === true);

        return isRefused === true ? null : ascii;
    }

    /**
     * What says a value is not a string: the message of the rules that take a string only.
     */
    protected incorrectInput(property: string, value: unknown): string {
        return `${this.label(property)} must be a string. ${this.typeName(value)} given.`;
    }

    /**
     * Whether a string is an email address (`Yiisoft\Validator\Rule\EmailHandler`).
     */
    protected isEmail(value: string, idn: boolean): boolean {
        const parts = EMAIL_PARTS.exec(value)?.groups ?? null;
        let isValid: boolean;

        if (parts === null) {
            isValid = idn === true && IDN_EMAIL.test(value) === true;
        } else {
            let local: string | null = parts.local;
            let domain: string | null = parts.domain;
            let subject = value;

            if (idn === true) {
                local = this.idnToAscii(parts.local);
                domain = this.idnToAscii(parts.domain);
                subject = `${parts.name}${parts.open}${this.isLoose(local) === true ? parts.local : local}@${this.isLoose(domain) === true ? parts.domain : domain}${parts.close}`;
            }

            const localLength = local === null ? null : Buffer.byteLength(local);
            const domainLength = domain === null ? null : Buffer.byteLength(domain);

            isValid = (localLength === null || localLength <= 64)
                && (localLength === null || domainLength === null || localLength + domainLength <= DOMAIN_MAX)
                && EMAIL.test(subject) === true;
        }

        return isValid;
    }

    /**
     * Whether a rule that is skipped on an empty value is skipped: `null`, an empty string, an empty list
     * (`Yiisoft\Validator\EmptyCondition\WhenEmpty`).
     */
    protected isEmpty(value: unknown): boolean {
        return value === null
            || value === undefined
            || value === ''
            || (isPhpIterable(value) === true && phpIterableValues(value).length === 0);
    }

    /**
     * Whether an international name was not converted, as `$name == false` tells in the PHP: no name, an empty one,
     * or `0`.
     */
    protected isLoose(name: string | null): boolean {
        return name === null || name === '' || name === '0';
    }

    /**
     * The name of a property at the start of a message: its first letter in upper case.
     */
    protected label(property: string): string {
        const [first = '', ...others] = [...property];

        return `${first.toUpperCase()}${others.join('')}`;
    }

    /**
     * A number as `Yiisoft\Strings\NumericHelper::normalize()` writes it before it is matched: without a space, a
     * dot for a comma, and its last dot only.
     */
    protected normalized(value: number | bigint | string): string {
        let text: string;

        if (typeof value === 'string') {
            text = value;
        } else if (typeof value === 'bigint') {
            text = value.toString();
        } else {
            text = phpNumber(value);
        }

        return text.replace(/ /g, '').replace(/,/g, '.').replace(/\.(?=[^\n]*\.)/g, '');
    }

    /**
     * The type of a value as `get_debug_type()` names it in the PHP.
     */
    protected typeName(value: unknown): string {
        let name: string;

        if (value === null || value === undefined) {
            name = 'null';
        } else if (typeof value === 'boolean') {
            name = 'bool';
        } else if (typeof value === 'bigint') {
            name = 'int';
        } else if (typeof value === 'number') {
            name = isPhpInteger(value) === true ? 'int' : 'float';
        } else if (typeof value === 'string') {
            name = 'string';
        } else if (Array.isArray(value) === true || (isPlainObject(value) === true && Object.keys(value as object).length > 0)) {
            name = 'array';
        } else if (isPlainObject(value) === true) {
            name = 'stdClass';
        } else {
            name = (value as object).constructor.name;
        }

        return name;
    }

    /**
     * `'1'`, `'0'`, and what the `==` of PHP takes for them: `true`, `false`, `1`, `0`, `'1.0'`…
     * (`Yiisoft\Validator\Rule\BooleanValueHandler`).
     */
    protected validateBoolean(property: string, value: unknown): IRuleViolation | null {
        let violation: IRuleViolation | null = null;

        if (typeof value !== 'boolean' && typeof value !== 'number' && typeof value !== 'bigint' && typeof value !== 'string') {
            violation = { constraint: IS_BOOLEAN, message: `The allowed types for ${property} are integer, float, string, boolean. ${this.typeName(value)} given.` };
        } else if (isPhpEqual(value, '1') === false && isPhpEqual(value, '0') === false) {
            violation = { constraint: IS_BOOLEAN, message: `${this.label(property)} must be either "1" or "0".` };
        }

        return violation;
    }

    /**
     * An email address (`Yiisoft\Validator\Rule\EmailHandler`).
     */
    protected validateEmail(property: string, rule: IEmailRule, value: unknown): IRuleViolation | null {
        let violation: IRuleViolation | null = null;

        if (isString(value) === false) {
            violation = { constraint: IS_EMAIL, message: this.incorrectInput(property, value) };
        } else if (this.isEmail(value, rule.idn) === false) {
            violation = { constraint: IS_EMAIL, message: `${this.label(property)} is not a valid email address.` };
        }

        return violation;
    }

    /**
     * One of the values, as the `==` of PHP compares them (`Yiisoft\Validator\Rule\InHandler`).
     */
    protected validateIn(property: string, rule: IInRule, value: unknown): IRuleViolation | null {
        return rule.values.some((allowed) => isPhpEqual(value, allowed) === true) === true
            ? null
            : { constraint: IS_IN, message: `${this.label(property)} is not in the list of acceptable values.` };
    }

    /**
     * An IP address of the version of the rule, without a subnet (`Yiisoft\Validator\Rule\IpHandler`).
     */
    protected validateIp(property: string, rule: IIpRule, value: unknown): IRuleViolation | null {
        let violation: IRuleViolation | null = null;

        if (isString(value) === false) {
            violation = { constraint: IS_IP, message: this.incorrectInput(property, value) };
        } else {
            const parts = IP_PARTS.exec(value)?.groups ?? null;
            const version = parts?.ip.includes(':') === true ? 6 : 4;

            if (parts === null) {
                violation = { constraint: IS_IP, message: `${this.label(property)} must be a valid IP address.` };
            } else if (parts.cidr !== undefined) {
                violation = { constraint: IS_IP, message: `${this.label(property)} must not be a subnet.` };
            } else if (parts.not !== undefined) {
                violation = { constraint: IS_IP, message: `${this.label(property)} must be a valid IP address.` };
            } else if (version !== rule.version) {
                violation = { constraint: IS_IP, message: `${this.label(property)} must not be an IPv${version} address.` };
            }
        }

        return violation;
    }

    /**
     * A string of the exact length of the rule, or of a length between its bounds, in characters
     * (`Yiisoft\Validator\Rule\LengthHandler`).
     */
    protected validateLength(property: string, rule: ILengthRule, value: unknown): IRuleViolation | null {
        const characters = (count: number): string => `${new Intl.NumberFormat('en-US').format(count)} ${count === 1 ? 'character' : 'characters'}`;
        let violation: IRuleViolation | null = null;

        if (isString(value) === false) {
            violation = { constraint: IS_LENGTH, message: this.incorrectInput(property, value) };
        } else {
            const length = [...value].length;

            if (rule.exactly !== null && length !== rule.exactly) {
                violation = { constraint: IS_LENGTH, message: `${this.label(property)} must contain exactly ${characters(rule.exactly)}.` };
            } else if (rule.min !== null && length < rule.min) {
                violation = { constraint: IS_LENGTH, message: `${this.label(property)} must contain at least ${characters(rule.min)}.` };
            } else if (rule.max !== null && length > rule.max) {
                violation = { constraint: IS_LENGTH, message: `${this.label(property)} must contain at most ${characters(rule.max)}.` };
            }
        }

        return violation;
    }

    /**
     * An integer or a number, in a number or in a string, between the bounds of the rule
     * (`Yiisoft\Validator\Rule\NumberHandler`). The bounds are compared as the PHP compares them.
     */
    protected validateNumber(property: string, rule: IIntegerRule | INumberRule, value: unknown): IRuleViolation | null {
        const isInteger = rule.rule === RuleType.INTEGER;
        const constraint = isInteger === true ? IS_INT : IS_NUMBER;
        let violation: IRuleViolation | null = null;

        if (typeof value !== 'number' && typeof value !== 'bigint' && typeof value !== 'string') {
            violation = { constraint, message: `The allowed types for ${property} are integer, float and string. ${this.typeName(value)} given.` };
        } else if ((isInteger === true ? INTEGER : NUMBER).test(this.normalized(value)) === false) {
            violation = { constraint, message: `${this.label(property)} must be ${isInteger === true ? 'an integer' : 'a number'}.` };
        } else if (rule.min !== null && phpCompare(value, rule.min) < 0) {
            violation = { constraint: MIN, message: `${this.label(property)} must be no less than ${phpNumber(rule.min)}.` };
        } else if (rule.max !== null && phpCompare(value, rule.max) > 0) {
            violation = { constraint: MAX, message: `${this.label(property)} must be no greater than ${phpNumber(rule.max)}.` };
        }

        return violation;
    }

    /**
     * A string that matches the pattern of the schema. The pattern is given as it is written to `RegExp`: a pattern
     * JavaScript cannot read matches nothing.
     */
    protected validateRegex(property: string, rule: IRegexRule, value: unknown): IRuleViolation | null {
        let violation: IRuleViolation | null = null;

        if (isString(value) === false) {
            violation = { constraint: MATCHES, message: this.incorrectInput(property, value) };
        } else {
            let isMatching = false;

            try {
                isMatching = matches(value, new RegExp(rule.pattern));
            } catch (error: unknown) {
                isMatching = false;
            }

            if (isMatching === false) {
                violation = { constraint: MATCHES, message: `${this.label(property)} is invalid.` };
            }
        }

        return violation;
    }

    /**
     * A value that is not blank: not `null`, not a string of spaces, not an empty list
     * (`Yiisoft\Validator\Rule\RequiredHandler`).
     */
    protected validateRequired(property: string, value: unknown): IRuleViolation | null {
        const isBlank = typeof value === 'string' ? phpTrim(value) === '' : this.isEmpty(value);

        return isBlank === true ? { constraint: IS_NOT_EMPTY, message: `${this.label(property)} cannot be blank.` } : null;
    }

    /**
     * A string (`Yiisoft\Validator\Rule\StringValueHandler`).
     */
    protected validateString(property: string, value: unknown): IRuleViolation | null {
        return isString(value) === true ? null : { constraint: IS_STRING, message: `${this.label(property)} must be a string.` };
    }

    /**
     * An HTTP or HTTPS URL of less than 2 000 bytes (`Yiisoft\Validator\Rule\UrlHandler`).
     */
    protected validateUrl(property: string, value: unknown): IRuleViolation | null {
        let violation: IRuleViolation | null = null;

        if (isString(value) === false) {
            violation = { constraint: IS_URL, message: this.incorrectInput(property, value) };
        } else if (Buffer.byteLength(value) >= 2000 || URL.test(value) === false) {
            violation = { constraint: IS_URL, message: `${this.label(property)} is not a valid URL.` };
        }

        return violation;
    }
}
