/** Return the first real company label; internal CMP identifiers are not names. */
export function normalizeCompanyName(...values: readonly unknown[]): string {
  for (const value of values) {
    if (typeof value !== 'string') continue;
    const companyName = value.trim();
    if (companyName && !/^CMP-\d+$/i.test(companyName)) return companyName;
  }

  return '';
}
