import { CardValue, FibonacciValue, Participant, TSHIRT_VALUES, Votes } from "@/lib/types";

export function alignmentForVotes(votes: Votes) {
  const values = Object.values(votes).filter((value) => value !== null);
  if (!values.length) return 0;
  const counts = values.reduce<Record<string, number>>((result, value) => {
    result[value] = (result[value] ?? 0) + 1;
    return result;
  }, {});
  return Math.round((Math.max(...Object.values(counts)) / values.length) * 100);
}

export function averageForVotes(votes: Votes) {
  const values = Object.values(votes).filter((value): value is FibonacciValue => typeof value === "number");
  if (!values.length) return 0;
  return values.reduce<number>((total, value) => total + value, 0) / values.length;
}

export function mostCommonSizes(votes: Votes) {
  const counts = new Map<CardValue, number>();
  for (const value of Object.values(votes)) {
    if (value !== null) counts.set(value, (counts.get(value) ?? 0) + 1);
  }
  const maximum = Math.max(0, ...Array.from(counts.values()));
  return TSHIRT_VALUES
    .filter((size) => counts.get(size) === maximum && maximum > 0)
    .join(" / ") || "—";
}

// A round is unanimous only when every active non-dealer participant has cast
// the same card. Missing or null votes are not agreement, and strict equality
// keeps numeric cards distinct from string cards (e.g. 1 !== "1").
export function isRoundUnanimous(participants: Participant[] | undefined, votes: Votes | undefined) {
  const eligible = (participants ?? []).filter((participant) => !participant.isDealer);
  if (!eligible.length) return false;
  const values = eligible.map((participant) => (votes ?? {})[participant.id]);
  if (values.some((value) => value === null || value === undefined)) return false;
  return values.every((value) => value === values[0]);
}

// A round only celebrates when the reveal transition itself happens: the same
// round was previously unseen or unrevealed and is now revealed and unanimous.
// Comparing against the previous state (rather than a raw boolean) means a fresh
// load into an already-revealed round, a changed round ID, or a non-unanimous
// reveal never animates.
export function shouldCelebrateUnanimityReveal(
  previous: { roundId: string; revealed: boolean } | null,
  current: { roundId: string; revealed: boolean; isUnanimous: boolean },
) {
  if (!previous) return false;
  if (previous.roundId !== current.roundId) return false;
  if (previous.revealed) return false;
  if (!current.revealed) return false;
  return current.isUnanimous === true;
}
