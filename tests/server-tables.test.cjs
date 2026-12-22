const assert = require("node:assert/strict");
const { test } = require("node:test");
const { loadModule } = require("./helpers.cjs");
const { loadTableFromSupabase } = loadModule("lib/server-tables");

test("archived seats are hidden without changing historical votes or metrics", async () => {
  const timestamp = "2026-11-20T12:00:00Z";
  const rows = {
    tables: [{ id: "room", slug: "room", name: "Room", creator_id: "creator", deck: "fibonacci" }],
    participants: [
      { id: "creator", table_id: "room", name: "Creator", is_creator: true, is_active: true, session_token_hash: "creator-token" },
      { id: "removed", table_id: "room", name: "Removed", is_active: false, session_token_hash: null },
    ],
    rounds: [
      { id: "round-1", table_id: "room", round_number: 1, revealed: true, created_at: timestamp, revealed_at: timestamp },
      { id: "round-2", table_id: "room", round_number: 2, revealed: false, created_at: timestamp },
    ],
    votes: [
      { table_id: "room", round_id: "round-1", participant_id: "creator", value: "8" },
      { table_id: "room", round_id: "round-1", participant_id: "removed", value: "2" },
    ],
  };
  const client = {
    from(table) {
      let data = rows[table];
      return {
        select() { return this; },
        eq(column, value) { data = data.filter((row) => row[column] === value); return this; },
        order() { return this; },
        maybeSingle() { return Promise.resolve({ data: data[0] ?? null }); },
        then(resolve, reject) { return Promise.resolve({ data }).then(resolve, reject); },
      };
    },
  };

  const table = await loadTableFromSupabase(client, "room", "revoked-token");
  assert.deepEqual(table.members.map((member) => member.id), ["creator"]);
  assert.equal(table.viewerId, null);
  assert.deepEqual(table.history[0].votes, { creator: 8, removed: 2 });
  assert.equal(table.history[0].average, 5);
  const alignment = table.history[0].alignment;

  // Archiving affects the roster, not the completed-round aggregates.
  rows.participants[1].is_active = true;
  const beforeRemoval = await loadTableFromSupabase(client, "room", "creator-token");
  assert.equal(beforeRemoval.members.length, 2);
  assert.equal(beforeRemoval.viewerId, "creator");
  assert.equal(beforeRemoval.history[0].alignment, alignment);
  assert.equal(beforeRemoval.history[0].average, table.history[0].average);
});
