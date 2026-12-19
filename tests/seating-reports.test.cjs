const test = require("node:test");
const assert = require("node:assert/strict");
const {
  buildCateringSummary,
  getSeatingRsvpStatus,
} = require("../.test-dist/lib/seating/reports.js");

test("catering summary counts only attending guests and their attending plus-ones", () => {
  const guests = [
    { id: "g1", first_name: "Ada", last_name: "Lovelace", guest_type: "Adult" },
    { id: "g2", first_name: "Grace", last_name: "Hopper", guest_type: "Adult" },
    { id: "g3", first_name: "Alan", last_name: "Turing", guest_type: "Adult" },
    { id: "g4", first_name: "Katherine", last_name: "Johnson", guest_type: "Adult" },
  ];
  const rsvps = [
    { guest_id: "g1", response: "attending", plus_one_attending: true },
    { guest_id: "g2", response: "undecided", plus_one_attending: false },
    { guest_id: "g3", response: "declined", plus_one_attending: false },
    { guest_id: "g4", response: "attending", plus_one_attending: false },
  ];
  const assignments = [
    { guest_id: "g1", table_id: "t1", seat_number: 3 },
    { guest_id: "g2", table_id: "t1", seat_number: 5 },
    { guest_id: "g3", table_id: "t2", seat_number: 1 },
  ];
  const tables = [
    { id: "t1", chart_id: "room1", name: "Table 1", capacity: 8 },
    { id: "t2", chart_id: "room1", name: "Table 2", capacity: 8 },
  ];

  assert.deepEqual(buildCateringSummary(guests, rsvps, assignments, tables), {
    confirmedGuests: 2,
    plusOneCovers: 1,
    totalConfirmedCovers: 3,
    assignedCovers: 2,
    unassignedCovers: 1,
    tables: [
      { tableId: "t1", tableName: "Table 1", capacity: 8, confirmedGuests: 1, plusOneCovers: 1, confirmedCovers: 2 },
      { tableId: "t2", tableName: "Table 2", capacity: 8, confirmedGuests: 0, plusOneCovers: 0, confirmedCovers: 0 },
    ],
  });
});

test("catering summary excludes archived/missing guests and assignments to unknown tables", () => {
  const guests = [{ id: "g1", first_name: "Ada", last_name: "Lovelace", guest_type: "Adult" }];
  const rsvps = [{ guest_id: "g1", response: "attending", plus_one_attending: false }];
  const assignments = [
    { guest_id: "missing", table_id: "t1", seat_number: 1 },
    { guest_id: "g1", table_id: "missing-table", seat_number: 1 },
  ];
  const tables = [{ id: "t1", chart_id: "room1", name: "Table 1", capacity: 8 }];

  const result = buildCateringSummary(guests, rsvps, assignments, tables);
  assert.equal(result.totalConfirmedCovers, 1);
  assert.equal(result.assignedCovers, 0);
  assert.equal(result.unassignedCovers, 1);
  assert.equal(result.tables[0].confirmedCovers, 0);
});

test("RSVP status helper treats a missing response as awaiting", () => {
  assert.equal(getSeatingRsvpStatus("g1", new Map()), "awaiting");
});
