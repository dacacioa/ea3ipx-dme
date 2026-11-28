import assert from "node:assert/strict"
import test from "node:test"

import references from "./dme-references.json" with { type: "json" }
import { parseDmeEndorsements } from "./dmeEndorsements.ts"
import { activityHasMinimumDuration, isDmeReference } from "./dmeRules.ts"

test("recognises five-digit URE DME references", () => {
  assert.equal(isDmeReference("01001"), true)
  assert.equal(isDmeReference("99999"), true)
  assert.equal(isDmeReference("ES-01001"), false)
  assert.equal(isDmeReference("1001"), false)
})

test("the generated official URE snapshot has coordinates for all municipalities", () => {
  assert.equal(references.length, 8132)
  assert.equal(references[0].ref, "01001")
  assert.ok(references.every((entry) => Number.isFinite(entry.lat) && Number.isFinite(entry.lon)))
})

test("parses endorsement counts from URE's GeoJSON as Polo data-file rows", () => {
  assert.deepEqual(
    parseDmeEndorsements({
      type: "FeatureCollection",
      features: [
        { properties: { ref: " 01001 ", suma: "1357" } },
        { properties: { ref: "not-a-DME-ref", suma: 42 } },
        { properties: { ref: "01002", suma: "unknown" } },
      ],
    }),
    [{ ref: "01001", endorsements: 1357 }],
  )
})

test("rejects an invalid or empty URE endorsement response", () => {
  assert.throws(() => parseDmeEndorsements({ features: "not-a-list" }), /Invalid DME endorsements response/)
  assert.throws(() => parseDmeEndorsements({ features: [{ properties: { ref: "no", suma: 1 } }] }), /no valid rows/)
})

test("DME minimum activity duration is one hour", () => {
  assert.equal(activityHasMinimumDuration(1_000, 1_000 + 59 * 60 * 1000), false)
  assert.equal(activityHasMinimumDuration(1_000, 1_000 + 60 * 60 * 1000), true)
  assert.equal(activityHasMinimumDuration(undefined, 1_000 + 60 * 60 * 1000), false)
})
