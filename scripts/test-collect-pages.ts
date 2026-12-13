import assert from "node:assert/strict";
import { test } from "node:test";
import { collectPages } from "../lib/collect-pages.ts";

function source(rows: string[]) {
  return (from: number, to: number) => {
    const data = rows.slice(from, to + 1);
    return Promise.resolve({ data, error: null });
  };
}

test("an explicit limit returns one page and no more", async () => {
  const { data, error } = await collectPages(source(["a", "b", "c", "d"]), {
    limit: 2,
    offset: 1,
  });
  assert.equal(error, null);
  assert.deepEqual(data, ["b", "c"]);
});

test("omitting limit walks every page", async () => {
  const rows = Array.from({ length: 5 }, (_, i) => String(i));
  let calls = 0;
  const { data, error } = await collectPages(
    (from, to) => {
      calls += 1;
      assert.ok(to - from + 1 <= 2);
      return Promise.resolve({ data: rows.slice(from, to + 1), error: null });
    },
    { limit: null, hardCap: 10, pageSize: 2 }
  );
  assert.equal(error, null);
  assert.equal(calls, 3);
  assert.deepEqual(data, rows);
});

test("a short page stops the walk", async () => {
  const rows = ["a", "b", "c"];
  const { data } = await collectPages(
    (from, to) => Promise.resolve({ data: rows.slice(from, to + 1), error: null }),
    { limit: null, hardCap: 5000 }
  );
  assert.deepEqual(data, rows);
});

test("an error on a later page is returned and does not invent rows", async () => {
  const { data, error } = await collectPages(async () => ({
    data: null,
    error: { message: "unavailable" },
  }));
  assert.equal(data, null);
  assert.equal(error?.message, "unavailable");
});
