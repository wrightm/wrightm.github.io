// The one rule for naming a figure. A figure's id is its guide's folders, then its name
// ("hash-map/put"), and every part follows the same rule.

const NAME = "[a-z0-9-]+";
const WHOLE_NAME = new RegExp(`^${NAME}$`);

/** Whether `name` is lower-case letters, digits and hyphens. */
export function isFigureName(name: string): boolean {
  return WHOLE_NAME.test(name);
}

/** One or more folders, then a name: "hash-map/put". */
export const FIGURE_ID = new RegExp(`^(?:${NAME}/)+${NAME}$`);

/**
 * A figure's still as Markdown writes it, `animations/<name>.svg` with an optional `#fragment`,
 * capturing whatever is written as the name, so that a name that breaks the rule can be named.
 */
export const FIGURE_IMAGE = /^(?:.*\/)?animations\/([^/#]+)\.svg(?:#.*)?$/;
