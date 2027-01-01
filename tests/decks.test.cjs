const assert = require("node:assert/strict");
const { test } = require("node:test");
const { loadModule } = require("./helpers.cjs");

const { DECKS } = loadModule("lib/types");
const { alignmentForVotes, averageForVotes, mostCommonSizes, isRoundUnanimous, shouldCelebrateUnanimityReveal } = loadModule("lib/voting");
const { createTableRecord } = loadModule("lib/store");

function seat(id, isDealer = false) {
  return { id, name: id, team: "", isCreator: false, isDealer, joinedAt: "", lastSeenAt: "" };
}

test("both decks contain the expected cards", () => {
  assert.deepEqual(DECKS.fibonacci.values, [1, 2, 3, 5, 8, 13, 21]);
  assert.equal(DECKS["t-shirt-sizes"].name, "T-shirt Sizes");
  assert.deepEqual(DECKS["t-shirt-sizes"].values, ["XS", "S", "M", "L", "XL", "XXL"]);
});

test("table creation defaults to Fibonacci and preserves the selected deck", () => {
  const options = { tableName: "Test", creatorName: "Dealer", mode: "participant" };
  assert.equal(createTableRecord(options).deck, "fibonacci");
  assert.equal(createTableRecord({ ...options, deck: "t-shirt-sizes" }).deck, "t-shirt-sizes");
});

test("Fibonacci averages and alignment remain numeric", () => {
  assert.equal(averageForVotes({ a: 3, b: 5, c: 13 }), 7);
  assert.equal(alignmentForVotes({ a: 3, b: 3, c: 5 }), 67);
});

test("T-shirt alignment uses matching sizes, not numeric arithmetic", () => {
  assert.equal(alignmentForVotes({ a: "M", b: "M", c: "XL" }), 67);
  assert.equal(mostCommonSizes({ a: "M", b: "M", c: "XL" }), "M");
  assert.equal(averageForVotes({ a: "M", b: "XL" }), 0);
});

test("tied sizes are returned in deck order", () => {
  assert.equal(mostCommonSizes({ a: "XXL", b: "S", c: "M" }), "S / M / XXL");
});

test("empty votes have no alignment, average, or most common size", () => {
  assert.equal(alignmentForVotes({}), 0);
  assert.equal(averageForVotes({}), 0);
  assert.equal(mostCommonSizes({}), "—");
});

test("a round is unanimous only when every matching number card agrees", () => {
  const players = [seat("a"), seat("b"), seat("c")];
  assert.equal(isRoundUnanimous(players, { a: 8, b: 8, c: 8 }), true);
  assert.equal(isRoundUnanimous(players, { a: 8, b: 5, c: 8 }), false);
});

test("a round is unanimous when every matching size card agrees", () => {
  const players = [seat("a"), seat("b")];
  assert.equal(isRoundUnanimous(players, { a: "XL", b: "XL" }), true);
  assert.equal(isRoundUnanimous(players, { a: "XL", b: "L" }), false);
});

test("a missing or null vote is never agreement", () => {
  const players = [seat("a"), seat("b")];
  assert.equal(isRoundUnanimous(players, { a: 8 }), false);
  assert.equal(isRoundUnanimous(players, { a: 8, b: null }), false);
  assert.equal(isRoundUnanimous(players, { a: 8, b: undefined }), false);
});

test("the dealer never counts toward unanimity", () => {
  const players = [seat("dealer", true), seat("a"), seat("b")];
  // The dealer's differing vote is ignored; only the non-dealer seats decide.
  assert.equal(isRoundUnanimous(players, { dealer: 1, a: 8, b: 8 }), true);
  assert.equal(isRoundUnanimous(players, { a: 8, b: 8 }), true);
  // A dealer who has not voted cannot block a unanimous table.
  assert.equal(isRoundUnanimous(players, { a: 5, b: 5 }), true);
});

test("a round with no eligible voters is not unanimous", () => {
  assert.equal(isRoundUnanimous([seat("dealer", true)], { dealer: 8 }), false);
  assert.equal(isRoundUnanimous([], {}), false);
  assert.equal(isRoundUnanimous(undefined, undefined), false);
});

test("numeric and string cards are compared strictly", () => {
  const players = [seat("a"), seat("b")];
  // 8 (number) and "8" (string) are distinct card values, never a match.
  assert.equal(isRoundUnanimous(players, { a: 8, b: "8" }), false);
});

test("a null previous state never celebrates, even when the current round is a revealed unanimous one", () => {
  // Initial load: there is no prior state to compare against, so no burst fires.
  assert.equal(shouldCelebrateUnanimityReveal(null, { roundId: "r1", revealed: true, isUnanimous: true }), false);
});

test("a round becoming unanimous while still unrevealed does not celebrate", () => {
  // The final matching vote just landed, but the cards have not been revealed yet.
  assert.equal(shouldCelebrateUnanimityReveal({ roundId: "r1", revealed: false }, { roundId: "r1", revealed: false, isUnanimous: true }), false);
});

test("an unrevealed round turning revealed and unanimous celebrates", () => {
  // The reveal countdown completed and the cards are on the table.
  assert.equal(shouldCelebrateUnanimityReveal({ roundId: "r1", revealed: false }, { roundId: "r1", revealed: true, isUnanimous: true }), true);
});

test("a revealed round that is not unanimous does not celebrate", () => {
  assert.equal(shouldCelebrateUnanimityReveal({ roundId: "r1", revealed: false }, { roundId: "r1", revealed: true, isUnanimous: false }), false);
});

test("a round that was already revealed does not celebrate again", () => {
  assert.equal(shouldCelebrateUnanimityReveal({ roundId: "r1", revealed: true }, { roundId: "r1", revealed: true, isUnanimous: true }), false);
});

test("a change of round ID does not celebrate", () => {
  assert.equal(shouldCelebrateUnanimityReveal({ roundId: "r1", revealed: false }, { roundId: "r2", revealed: true, isUnanimous: true }), false);
});
