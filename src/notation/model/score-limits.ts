/** Upper bounds on score size, so a large or malicious score can't freeze the page. */
export interface ScoreLimits {
  /** Most master bars a score may have. */
  maxMasterBarCount: number;
  /** Most tracks a score may have. */
  maxTrackCount: number;
}

/** Limits used when the editor config or a loader doesn't set them. */
export const DEFAULT_SCORE_LIMITS: Readonly<ScoreLimits> = {
  maxMasterBarCount: 5000,
  maxTrackCount: 64,
};

/** Most strings an instrument may have; matches the largest default tuning. */
export const MAX_INSTRUMENT_STRINGS_COUNT = 12;

/** Highest fret count an instrument may have. */
export const MAX_INSTRUMENT_FRETS_COUNT = 36;

/** Resolves one limit: a positive integer, or Infinity to turn it off. */
function resolveLimit(
  value: number | undefined,
  defaultValue: number,
  name: string
): number {
  const resolved = value === undefined ? defaultValue : value;
  const isValid =
    resolved === Infinity || (Number.isInteger(resolved) && resolved >= 1);
  if (!isValid) {
    throw new Error(`${name} must be a positive integer or Infinity`);
  }
  return resolved;
}

/**
 * Fills omitted limits with defaults.
 * @param prefix Start of the error message, such as "TabUIEditor limits".
 * @throws If a limit isn't a positive integer or Infinity.
 */
export function resolveScoreLimits(
  limits: Partial<ScoreLimits> = {},
  prefix: string = "Score limits"
): ScoreLimits {
  return {
    maxMasterBarCount: resolveLimit(
      limits.maxMasterBarCount,
      DEFAULT_SCORE_LIMITS.maxMasterBarCount,
      `${prefix} maxMasterBarCount`
    ),
    maxTrackCount: resolveLimit(
      limits.maxTrackCount,
      DEFAULT_SCORE_LIMITS.maxTrackCount,
      `${prefix} maxTrackCount`
    ),
  };
}

/** Describes the first limit that the counts exceed, or returns undefined when they fit. */
export function getScoreLimitViolation(
  masterBarCount: number,
  trackCount: number,
  limits: ScoreLimits
): string | undefined {
  if (masterBarCount > limits.maxMasterBarCount) {
    return `score has ${masterBarCount} bars; the limit is ${limits.maxMasterBarCount}`;
  }
  if (trackCount > limits.maxTrackCount) {
    return `score has ${trackCount} tracks; the limit is ${limits.maxTrackCount}`;
  }
  return undefined;
}
