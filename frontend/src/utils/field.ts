export const MASKED_VALUE = '****'

/** Field is redacted — user knows it exists but can't see the value */
export const isMasked = (value: unknown): boolean => value === MASKED_VALUE

/** Field is hidden — user has no knowledge of this field */
export const isHidden = (value: unknown): boolean => value === null || value === undefined

/** Field has a real, visible value */
export const isVisible = (value: unknown): boolean => !isMasked(value) && !isHidden(value)
