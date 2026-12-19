/**
 * @copyright 2010-2026 Blackcube - Philippe Gaultier
 * @license https://www.blackcube.io/license
 * @link https://www.blackcube.io
 */

/**
 * A rule a value does not hold: the name of the constraint, as `class-validator` names it (`isEmail`, `min`…), and
 * its message.
 */
export interface IRuleViolation {
    constraint: string;
    message: string;
}
