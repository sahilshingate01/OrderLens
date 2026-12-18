import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import {
  parse,
  check,
  amount,
  link,
  total,
  relink,
  rows,
  ready,
  draft,
  money,
  type Run,
} from "../src/engine";
const a = readFileSync("public/quote.csv", "utf8"),
  b = readFileSync("public/order.csv", "utf8");
const q = parse(a),
  p = parse(b),
  scores = q.map((x) => p.map((y) => (x.id === 4 && y.id === 6 ? 0.71 : 0)));
const run: Run = {
  q,
  p,
  scores,
  links: link(q, p, scores),
  input: {
    a,
    b,
    quote: "Q",
    order: "P",
    buyer: "Synthetic",
    baseline: 8,
    sample: true,
    currency: "INR",
  },
  start: 1,
  ms: 1,
  model: false,
  tokens: 0,
  choices: {},
  log: [],
};
test("offsetting price and volume differences survive equal totals", () => {
  assert.equal(total(q), 39000000);
  assert.equal(total(q), total(p));
  assert.deepEqual(
    rows(run)
      .filter((x) => x.flags.length)
      .map((x) => x.flags),
    [["Unit price"], ["Quantity"], ["Revision"], ["Part identity"]],
  );
  assert.equal(
    rows(run).reduce((s, x) => s + Math.abs(x.delta), 0),
    2400000,
  );
});
test("no duplicate assignment even under conflicting rankings", () => {
  const same = q.map((x) => ({ ...x, sku: "" }));
  const matches = link(
    same,
    p,
    q.map(() => p.map(() => 0.9)),
  );
  assert.equal(new Set(matches).size, q.length);
});
test("identical unique codes beat conflicting similarity", () => {
  assert.equal(
    link(
      q,
      p,
      q.map(() => p.map(() => 1)),
    )[0],
    1,
  );
});
test("ambiguous codes are flagged", () => {
  assert.ok(
    check(q[0], p[1], { ...run, q: [q[0], q[0]] }).flags.includes(
      "Repeated code",
    ),
  );
});
test("model fallback leaves unknown terms unpaired", () => {
  const r = {
    ...run,
    links: link(
      q,
      p,
      q.map(() => p.map(() => 0)),
    ),
  };
  assert.equal(rows(r).filter((x) => !x.p || !x.q).length, 2);
});
test("moving a link clears decisions and displaces existing pairing", () => {
  const r = relink(
    { ...run, end: 1, choices: { "0-1": { action: "Query buyer", note: "" } } },
    0,
    0,
  );
  assert.equal(r.links[3], -1);
  assert.deepEqual(r.choices, {});
  assert.equal(r.end, undefined);
  assert.equal(
    rows(r).reduce((s, x) => s + x.delta, 0),
    total(p) - total(q),
  );
});
test("draft needs decisions and human checkpoint", () => {
  assert.equal(ready(run), false);
  assert.throws(() => draft(run));
  assert.throws(() => draft({ ...run, end: 1 }));
});
test("no private notes or accepted/held parts in buyer message", () => {
  const r: Run = { ...run, choices: {} };
  rows(r).forEach((x, i) => {
    if (x.flags.length)
      r.choices[x.key] = {
        action:
          i === 0
            ? "Query buyer"
            : i === 2
              ? "Hold internally"
              : "Accept change",
        note: "private",
      };
  });
  assert.equal(ready(r), true);
  assert.throws(() => draft(r));
  const email = draft({ ...r, end: 2 });
  assert.match(email, /drive shaft/);
  assert.doesNotMatch(email, /private|bracket|collar|flange/);
});
test("tabs, decimal exactness and aliases", () => {
  const [x] = parse("part no\titem\tquantity\trate\nA\tBearing\t3\t0.10");
  assert.equal(amount(x), 30);
  assert.equal(money("USD", 30), "$0.30");
});
test("missing fields, units, delivery and blank revision raise flags", () => {
  const x = { ...q[0], rev: "", due: "", unit: "" };
  assert.deepEqual(check(x, x, run).flags, [
    "Unit",
    "No revision",
    "No delivery",
  ]);
  assert.ok(
    check(q[0], { ...q[0], due: "2027-06-18" }, run).flags.includes("Delivery"),
  );
});
for (const invalid of [
  "A,0,9",
  "A,-1,4",
  "A,1,1.009",
  "A,1,=2+2",
  "A,1,NaN",
  "A,4,100,0",
  ",2,4",
  "A,9999999,999999999",
]) {
  test("reject invalid input " + invalid, () =>
    assert.throws(() => parse("Description,Qty,Price\n" + invalid)),
  );
}
test("reject ambiguous headers and huge tables", () => {
  assert.throws(() =>
    parse("Description,Qty,Price,Currency\nA,1,5,USD", "INR"),
  );
  assert.throws(() => parse("Description,Quantity,Qty,Price\nA,1,1,2"));
  assert.throws(() => parse("Description,Qty,Price\n" + "A,1,2\n".repeat(101)));
});
test("reordering and intentionally dropping rows conserves the total delta", () => {
  for (let i = 0; i < 12; i++) {
    const sub = p
      .filter((_, id) => id !== i)
      .reverse()
      .map((x, id) => ({ ...x, id }));
    const n = { ...run, p: sub, links: link(q, sub, scores) };
    assert.equal(
      rows(n).reduce((s, t) => s + t.delta, 0),
      total(sub) - total(q),
    );
  }
});
