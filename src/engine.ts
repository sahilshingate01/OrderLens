import Papa from "papaparse";
export type Part = {
  id: number;
  sku: string;
  name: string;
  qty: number;
  unit: string;
  price: number;
  rev: string;
  due: string;
};
export type Input = {
  buyer: string;
  quote: string;
  order: string;
  currency: string;
  a: string;
  b: string;
  sample: boolean;
  baseline: number;
};
export type Choice = {
  action: "Query buyer" | "Accept change" | "Hold internally";
  note: string;
};
export type Run = {
  input: Input;
  q: Part[];
  p: Part[];
  links: number[];
  scores: number[][];
  model: boolean;
  tokens: number;
  ms: number;
  choices: Record<string, Choice>;
  log: string[];
  start: number;
  end?: number;
};
const columns = {
  sku: [
    "sku",
    "code",
    "itemcode",
    "partnumber",
    "partno",
    "part",
    "itemno",
    "productcode",
  ],
  name: [
    "description",
    "name",
    "item",
    "product",
    "itemdescription",
    "partname",
    "productname",
  ],
  qty: ["qty", "quantity", "orderedquantity", "orderqty"],
  unit: ["unit", "uom", "units", "unitofmeasure"],
  price: ["unitprice", "rate", "price", "unitcost", "priceperunit"],
  rev: ["revision", "rev", "drawingrev", "version"],
  due: ["delivery", "deliverydate", "due", "duedate", "shipdate"],
};
export function parse(raw: string, currency?: string): Part[] {
  if (raw.length > 200000) throw Error("Use a table under 200 KB.");
  const r = Papa.parse<string[]>(raw.trim(), {
    skipEmptyLines: "greedy",
    delimitersToGuess: [",", "\t", ";", "|"],
  });
  if (r.errors.length || r.data.length < 2)
    throw Error(
      "Paste a header and at least one complete row. Check separators and quotes.",
    );
  const [headers, ...data] = r.data;
  if (data.length > 100) throw Error("Limit each table to 100 lines.");
  const keys = headers.map((h) => h.toLowerCase().replace(/[^a-z0-9]/g, ""));
  const currencies = keys.flatMap((k, i) =>
    ["currency", "currencycode", "ccy"].includes(k) ? [i] : [],
  );
  const indexes = Object.entries(columns).map(([k, set]) => {
    let hits = keys.flatMap((x, i) => (set.includes(x) ? [i] : []));
    if (hits.length > 1)
      throw Error("Multiple columns for " + k + ". Keep just one.");
    if (!hits.length && ["qty", "price", "name"].includes(k))
      throw Error(
        "Missing " +
          (k === "name"
            ? "Description"
            : k === "price"
              ? "Unit price"
              : "Qty") +
          " column.",
      );
    return hits[0] ?? -1;
  });
  let sum = 0;
  return data.map((row, i) => {
    const err = (s: string) => {
      throw Error("Row " + (i + 2) + " · " + s);
    };
    if (
      currency &&
      currencies.some((j) => row[j]?.trim().toUpperCase() !== currency)
    )
      err("Currency differs from the selected currency or is missing.");
    if (row.length !== headers.length) err("Column count differs from header.");
    const [sku, name, qty, unit, rawPrice, rev, due] = indexes.map(
      (j) => row[j]?.trim() || "",
    );
    if (
      !name ||
      name.length > 240 ||
      [sku, unit, rev, due].some((x) => x.length > 60)
    )
      err("Check description (1–240 characters) and fields (up to 60).");
    if (!/^\d{1,7}$/.test(qty) || +qty === 0)
      err("Quantity must be a positive whole number.");
    if (!/^\d{1,9}(\.\d{1,2})?$/.test(rawPrice))
      err(
        "Use plain unit prices, up to two decimals, without currency signs or commas.",
      );
    const price = Math.round(Number(rawPrice) * 100);
    sum += price * Number(qty);
    if (sum > 1e14) err("Table total exceeds the supported limit.");
    return { id: i, sku, name, qty: +qty, unit, price, rev, due };
  });
}
export const amount = (p?: Part) => (p ? p.price * p.qty : 0);
export const total = (a: Part[]) => a.reduce((s, p) => s + amount(p), 0);
export const money = (currency: string, n: number, signed = false) =>
  (signed && n > 0 ? "+" : "") +
  new Intl.NumberFormat(currency === "INR" ? "en-IN" : "en-US", {
    style: "currency",
    currency,
    minimumFractionDigits: n % 100 ? 2 : 0,
    maximumFractionDigits: 2,
  }).format(n / 100);
const norm = (s: string) => s.toLowerCase().replace(/\s+/g, " ").trim();
const same = (a: string, b: string) => norm(a) === norm(b);
const count = (list: Part[], x: Part) =>
  list.filter((y) => same(x.sku, y.sku)).length;
export function link(q: Part[], p: Part[], scores: number[][]) {
  const links = q.map(() => -1),
    used = new Set<number>();
  // Reserve only unique exact codes. All other assignments stay reviewable.
  q.forEach((a, i) => {
    if (a.sku && count(q, a) === 1 && count(p, a) === 1) {
      links[i] = p.findIndex((b) => same(a.sku, b.sku));
      used.add(links[i]);
    }
  });
  const candidates = q.flatMap((a, i) =>
    p.map((b, j) => ({ i, j, rank: same(a.name, b.name) ? 2 : scores[i][j] })),
  );
  for (const { i, j, rank } of candidates.sort((a, b) => b.rank - a.rank)) {
    if (rank >= 0.53 && links[i] === -1 && !used.has(j)) {
      links[i] = j;
      used.add(j);
    }
  }
  return links;
}
export function check(q: Part | undefined, p: Part | undefined, r: Run) {
  const flags: string[] = [];
  if (!p || !q) flags.push(q ? "Missing from PO" : "Extra PO line");
  else {
    if (q.price !== p.price) flags.push("Unit price");
    if (q.qty !== p.qty) flags.push("Quantity");
    if (q.rev !== p.rev) flags.push("Revision");
    if (q.due !== p.due) flags.push("Delivery");
    if (!q.unit || !p.unit || q.unit !== p.unit) flags.push("Unit");
    if (!q.sku || q.sku !== p.sku || !same(q.name, p.name))
      flags.push("Part identity");
    if ((q.sku && count(r.q, q) > 1) || (p.sku && count(r.p, p) > 1))
      flags.push("Repeated code");
    if (!q.rev && !p.rev) flags.push("No revision");
    if (!q.due && !p.due) flags.push("No delivery");
  }
  let key = (q?.id ?? "x") + "-" + (p?.id ?? "x");
  return {
    q,
    p,
    flags,
    key,
    delta: amount(p) - amount(q),
    choice: r.choices[key],
  };
}
export type Pair = ReturnType<typeof check>;
export function rows(r: Run) {
  return [
    ...r.q.map((q, i) => check(q, r.p[r.links[i]], r)),
    ...r.p
      .filter((p) => !r.links.includes(p.id))
      .map((p) => check(undefined, p, r)),
  ];
}
export function relink(r: Run, i: number, j: number): Run {
  const links = [...r.links],
    other = links.indexOf(j);
  if (other >= 0 && j >= 0) links[other] = -1;
  links[i] = j;
  return {
    ...r,
    links,
    choices: {},
    end: undefined,
    log: [
      ...r.log,
      "Quote row " +
        (i + 2) +
        " → " +
        (j < 0 ? "unpaired" : "PO row " + (j + 2)) +
        ". All decisions reset.",
    ],
  };
}
export const ready = (r: Run) =>
  rows(r).every((x) => !x.flags.length || !!x.choice);
export function facts(t: Pair, c: string) {
  const a = t.q,
    b = t.p;
  return [
    ["Part code", a?.sku, b?.sku, "Part identity"],
    ["Description", a?.name, b?.name, "Part identity"],
    ["Quantity", a?.qty.toString(), b?.qty.toString(), "Quantity"],
    ["Unit", a?.unit, b?.unit, "Unit"],
    [
      "Unit price",
      a && money(c, a.price),
      b && money(c, b.price),
      "Unit price",
    ],
    ["Revision", a?.rev, b?.rev, "Revision"],
    ["Delivery", a?.due, b?.due, "Delivery"],
    ["Line total", a && money(c, amount(a)), b && money(c, amount(b)), "Total"],
  ].map(([label, x, y, flag]) => ({
    label: label!,
    a: x || "—",
    b: y || "—",
    diff: !a || !b || x !== y || (!x && !y),
    flag,
  }));
}
export function draft(r: Run) {
  if (!ready(r) || !r.end)
    throw Error("Complete the founder checkpoint first.");
  const { buyer, order, quote, currency } = r.input;
  const asks = rows(r).filter((t) => t.choice?.action === "Query buyer");
  if (!asks.length) return "";
  return (
    "Subject: Clarifications on " +
    order +
    " against " +
    quote +
    "\n\nHello " +
    buyer +
    " team,\n\nBefore we confirm " +
    order +
    ", could you check the following against " +
    quote +
    "?\n\n" +
    asks
      .map((t, i) => {
        const { q, p } = t;
        const diffs =
          q && p
            ? facts(t, currency)
                .filter((f) => f.diff && f.label !== "Line total")
                .map((f) =>
                  !f.a || (f.a === "—" && f.b === "—")
                    ? "Please confirm " + f.label.toLowerCase()
                    : f.label + ": " + f.a + " (quote) → " + f.b + " (PO)",
                )
                .join(", ") ||
              "Please verify the repeated part code and intended quantities."
            : q
              ? "Quoted but missing from the order. Please confirm whether to omit this line."
              : "Additional order line. Please confirm whether a new quote is needed.";
        return (
          i +
          1 +
          ". " +
          (q || p)!.name +
          " [" +
          ((q || p)!.sku || "no code") +
          "] — " +
          diffs
        );
      })
      .join("\n") +
    "\n\nPlease confirm the intended details or send a revised order. We will wait for clarification before proceeding.\n\nThank you."
  );
}
