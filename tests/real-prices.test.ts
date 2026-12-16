// Runs the site's real queries against a small in-memory copy of the D1 schema.
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { before, test } from "node:test";

import * as dal from "../src/lib/medicines-dal";

type Value = string | number | null;

/** The part of the Cloudflare D1 API that the site uses, backed by SQLite. */
function d1(db: DatabaseSync) {
  const statement = (sql: string, args: Value[] = []) => ({
    bind: (...values: Value[]) => statement(sql, values),
    all: async () => ({ results: db.prepare(sql).all(...args) }),
    first: async () => db.prepare(sql).get(...args) ?? null,
    run: async () => db.prepare(sql).run(...args),
  });
  return { prepare: (sql: string) => statement(sql) };
}

before(() => {
  const db = new DatabaseSync(":memory:");
  db.exec(readFileSync(new URL("../sql/d1-schema.sql", import.meta.url), "utf8"));
  db.exec(`
    INSERT INTO medicines (id, name, generic_name, category, active_ingredient) VALUES
      (1, 'Vitamin D 1000IU', 'Colecalciferol', 'supplement', 'Colecalciferol'),
      (2, 'Zinc 25mg',        'Zinc',           'supplement', 'Zinc');
    INSERT INTO pharmacy_prices (medicine_id, pharmacy_name, pharmacy_url, price_gbp, source) VALUES
      (1, 'Boots',             'https://example.com/1', 2.49, 'estimated'),
      (1, 'Holland & Barrett', 'https://example.com/2', 5.99, 'holland_barrett'),
      (2, 'Superdrug',         'https://example.com/3', 1.99, 'estimated');
    INSERT INTO ingredients (medicine_id, ingredient_name) VALUES (2, 'Zinc');
  `);
  // OpenNext reads the Cloudflare bindings from this symbol.
  Object.assign(globalThis, {
    [Symbol.for("__cloudflare-context__")]: { env: { DB: d1(db) }, ctx: {}, cf: {} },
  });
});

test("the product page leaves out estimated prices", async () => {
  const prices = await dal.getPricesByMedicineId(1);
  assert.deepEqual(prices.map((p) => p.pharmacy_name), ["Holland & Barrett"]);
});

test("search shows the lowest real price, or none at all", async () => {
  const { rows, total } = await dal.searchMedicines("");
  const lowest = Object.fromEntries(rows.map((r) => [r.name, r.min_price]));
  assert.equal(total, 2);
  assert.equal(lowest["Vitamin D 1000IU"], 5.99);
  assert.equal(lowest["Zinc 25mg"], null);
});

test("the 'has a price' filter ignores estimates", async () => {
  const { rows } = await dal.searchMedicines("", 60, 0, "all", undefined, undefined,
    "price_asc", true);
  assert.deepEqual(rows.map((r) => r.name), ["Vitamin D 1000IU"]);
});

test("category tiles use real prices", async () => {
  const rows = await dal.getFeaturedByCategory("supplement");
  assert.deepEqual(rows.map((r) => r.min_price), [5.99, null]);
});

test("retailers with only estimated prices are not listed", async () => {
  const names = (await dal.getPharmacyList()).map((p) => p.pharmacy_name);
  assert.deepEqual(names, ["Holland & Barrett"]);
  assert.equal((await dal.getRetailerCoverage()).length, 1);
  assert.equal((await dal.getMedicinesByPharmacy("superdrug")).total, 0);
});

test("ingredient search uses real prices", async () => {
  const { rows } = await dal.getMedicinesByIngredient("zinc");
  assert.deepEqual(rows.map((r) => [r.name, r.min_price]), [["Zinc 25mg", null]]);
});
