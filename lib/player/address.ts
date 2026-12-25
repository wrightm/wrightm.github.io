/** The address of one step of a figure: "#put-3" is the third step of the figure named "put". */
export function stepAddress(name: string, index: number): string {
  return `#${name}-${index + 1}`;
}

/**
 * The zero-based step a hash names, or null. Only a hash that `stepAddress` would itself
 * produce names a step, so "#put-03" and "#put-3.0" name none. The name is matched as text.
 */
export function parseStepAddress(hash: string, name: string, stepCount: number): number | null {
  const prefix = `#${name}-`;
  if (!hash.startsWith(prefix)) return null;
  const number = hash.slice(prefix.length);
  if (!/^[1-9][0-9]*$/.test(number)) return null;
  const index = Number(number) - 1;
  return index < stepCount ? index : null;
}
