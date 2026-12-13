/**
 * City commissions store members on `memberships` and mark the office
 * `seats.seat_type = 'appointed'`, often with no seat_holder row.
 * A membership is appointed only when that organization has an appointed
 * seat and the role is a member role. Liaisons and staff stay unlabeled.
 * Free-text candidacy notes are never used.
 */

const NON_MEMBER_ROLE =
  /\b(liaison|director|planner|engineer|staff|manager|coordinator|superintendent|clerk|attorney|counsel)\b/i;

export function isAppointedMemberRole(role: string | null | undefined): boolean {
  const text = (role ?? "").trim();
  if (!text) return false;
  if (/^former\b/i.test(text)) return false;
  return !NON_MEMBER_ROLE.test(text);
}

export function membershipIsAppointed(
  role: string | null | undefined,
  organizationHasAppointedSeat: boolean
): boolean {
  return organizationHasAppointedSeat && isAppointedMemberRole(role);
}

export function seatIsAppointed(seatType: string | null | undefined): boolean {
  return seatType === "appointed";
}
