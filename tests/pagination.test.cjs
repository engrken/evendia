const test = require("node:test");
const assert = require("node:assert/strict");
const { loadAllRows } = require("../.test-dist/lib/supabase/pagination.js");

test("loadAllRows requests contiguous pages and stops after a short page", async () => {
  const calls = [];
  const pages = [
    { data: [{ id: 1 }, { id: 2 }], error: null },
    { data: [{ id: 3 }], error: null },
  ];

  const result = await loadAllRows(async (from, to) => {
    calls.push([from, to]);
    return pages[calls.length - 1];
  }, 2);

  assert.deepEqual(calls, [[0, 1], [2, 3]]);
  assert.deepEqual(result, {
    data: [{ id: 1 }, { id: 2 }, { id: 3 }],
    error: null,
  });
});

test("loadAllRows requests a final empty page when the result ends on a page boundary", async () => {
  const calls = [];
  const result = await loadAllRows(async (from, to) => {
    calls.push([from, to]);
    if (from === 0) return { data: [1, 2], error: null };
    if (from === 2) return { data: [3, 4], error: null };
    return { data: [], error: null };
  }, 2);

  assert.deepEqual(calls, [[0, 1], [2, 3], [4, 5]]);
  assert.deepEqual(result, { data: [1, 2, 3, 4], error: null });
});

test("loadAllRows returns an empty list for null data", async () => {
  const result = await loadAllRows(async () => ({ data: null, error: null }), 10);
  assert.deepEqual(result, { data: [], error: null });
});

test("loadAllRows stops immediately and preserves the first page error", async () => {
  const expectedError = new Error("permission denied");
  const calls = [];
  const result = await loadAllRows(async (from, to) => {
    calls.push([from, to]);
    return from === 0
      ? { data: [1, 2], error: null }
      : { data: null, error: expectedError };
  }, 2);

  assert.deepEqual(calls, [[0, 1], [2, 3]]);
  assert.equal(result.data, null);
  assert.equal(result.error, expectedError);
});

test("loadAllRows rejects non-integer and out-of-range page sizes without querying", async () => {
  let calls = 0;
  const fetchPage = async () => {
    calls += 1;
    return { data: [], error: null };
  };

  for (const pageSize of [0, -1, 1.5, 1001, Number.NaN]) {
    const result = await loadAllRows(fetchPage, pageSize);
    assert.equal(result.data, null);
    assert.ok(result.error instanceof Error);
  }
  assert.equal(calls, 0);
});
