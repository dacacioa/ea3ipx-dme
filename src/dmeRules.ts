export const DME_REFERENCE_REGEX = /^[0-9]{5}$/
export const DME_MIN_ACTIVITY_MILLIS = 60 * 60 * 1000

export function isDmeReference(value: unknown): value is string {
  return typeof value === "string" && DME_REFERENCE_REGEX.test(value.trim())
}

export function activityHasMinimumDuration(startMillis: number | undefined, nowMillis: number): boolean {
  return typeof startMillis === "number" && Number.isFinite(startMillis) && nowMillis - startMillis >= DME_MIN_ACTIVITY_MILLIS
}
