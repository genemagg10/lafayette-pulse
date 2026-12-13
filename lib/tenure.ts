export type TenureStatus = "upcoming" | "current" | "past";

export function civilDay(value: string | null | undefined): string | null {
  if (!value) return null;
  const day = value.slice(0, 10);
  return /^\d{4}-\d{2}-\d{2}$/.test(day) ? day : null;
}

/** UTC civil day, matching the rest of the civic-graph date checks. */
export function todayISO(asOf: Date = new Date()): string {
  return asOf.toISOString().slice(0, 10);
}

/**
 * A start date after `asOf` is upcoming, even when end_date is null.
 * A null end date with no future start is current. An end date before
 * `asOf` is past. The end date on `asOf` itself is still current.
 */
export function tenureStatus(
  startDate: string | null | undefined,
  endDate: string | null | undefined,
  asOf: Date = new Date()
): TenureStatus {
  const today = todayISO(asOf);
  const start = civilDay(startDate);
  const end = civilDay(endDate);
  if (start && start > today) return "upcoming";
  if (end && end < today) return "past";
  return "current";
}

export function tenureRank(status: TenureStatus): number {
  if (status === "current") return 0;
  if (status === "upcoming") return 1;
  return 2;
}

/**
 * Current means the tenure has started (or has no start) and has not ended.
 * Pass `startDate` when it is known so a future start is not treated as current.
 */
export function isCurrentTenure(
  endDate: string | null | undefined,
  asOf: Date = new Date(),
  startDate?: string | null
): boolean {
  return tenureStatus(startDate, endDate, asOf) === "current";
}

/** Parenthetical for lists: " (upcoming)" or " (past)". */
export function tenureSuffix(
  tenure: TenureStatus | null | undefined,
  isCurrent?: boolean
): string {
  if (tenure === "upcoming") return " (upcoming)";
  if (tenure === "past") return " (past)";
  if (!tenure && isCurrent === false) return " (past)";
  return "";
}

/** Role tenure line. A future start reads as upcoming, not "present". */
export function formatTenureRange(
  startDate?: string | null,
  endDate?: string | null,
  asOf: Date = new Date()
): string {
  const today = todayISO(asOf);
  const from = civilDay(startDate);
  const to = civilDay(endDate);
  if (from && from > today) {
    if (!to) return `starts ${from}`;
    return `upcoming ${from} – ${to}`;
  }
  if (!from && !to) return "Current";
  if (!from) return `until ${to}`;
  if (!to) return `${from} – present`;
  return `${from} – ${to}`;
}
