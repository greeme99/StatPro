/** Run IDs share one form across analyses: `<type>-YYYYMMDDHHMMSS`. */
export function timestampRunId(prefix: string, now = new Date()) {
  return `${prefix}-${now.toISOString().replace(/[-:TZ.]/g, "").slice(0, 14)}`;
}
