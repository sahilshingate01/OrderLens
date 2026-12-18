import { useState } from "react";
import {
  ArrowRight,
  ArrowLeftRight,
  ChevronRight,
  Check,
  BadgeIndianRupee,
  Package,
  Files,
  ScanSearch,
  CircleCheck,
  CircleHelp,
  PauseCircle,
  GitCompareArrows,
  FileText,
  ClipboardList,
  Scale,
  ListFilter,
  ChevronsUpDown,
  LockKeyhole,
  Search,
  PencilLine,
  Network,
  BadgeDollarSign,
} from "lucide-react";
import {
  type Run,
  type Pair,
  type Choice,
  rows,
  money,
  total,
  ready,
  facts,
  relink,
} from "./engine";

export function Stats({ r }: { r: Run }) {
  const a = total(r.q),
    b = total(r.p),
    fmt = (n: number) => money(r.input.currency, n);
  const abs = rows(r).reduce((s, t) => s + Math.abs(t.delta), 0);
  const conflict = a === b && abs > 0;
  return (
    <section className="stats card">
      <div>
        <span>
          <FileText />
          Quoted total
        </span>
        <b>{fmt(a)}</b>
      </div>
      <div>
        <span>
          <ClipboardList />
          PO total
        </span>
        <b>{fmt(b)}</b>
      </div>
      <div>
        <span>
          <Scale />
          Net difference
        </span>
        <b>
          {fmt(b - a)} {a === b && <em className="success">Totals match</em>}
        </b>
      </div>
      <div className="drift">
        <span>
          <ArrowLeftRight />
          Absolute line changes
        </span>
        <b>{fmt(abs)}</b>
        <div className="bars" aria-label="Signed line changes">
          {rows(r)
            .slice(0, 16)
            .map((x) => (
              <i
                key={x.key}
                title={fmt(x.delta)}
                style={{
                  height:
                    (x.delta
                      ? Math.max(5, (Math.abs(x.delta) / abs) * 46)
                      : 3) + "px",
                  background:
                    x.delta < 0 ? "#ce4057" : x.delta ? "#3359ea" : "#adc0eb",
                  alignSelf:
                    x.delta < 0
                      ? "flex-end"
                      : x.delta
                        ? "flex-start"
                        : "center",
                }}
              />
            ))}
        </div>
        <small>
          {conflict
            ? "Offsetting changes cancel out in the total."
            : "Sum of absolute line differences. This is not a loss estimate."}
        </small>
      </div>
    </section>
  );
}
function reason(r: Run, t: Pair) {
  const { q, p } = t,
    c = r.input.currency;
  if (!q || !p)
    return "No paired row. Check for a split shipment, an extra item or a missing line before responding.";
  if (q.unit !== p.unit || !q.unit)
    return "Check the unit basis first. A box and a piece may use different rates. No unit conversion is assumed.";
  if (q.price !== p.price)
    return (
      money(c, Math.abs(p.price - q.price)) +
      " " +
      (p.price < q.price ? "less" : "more") +
      " per unit × " +
      p.qty +
      " ordered = " +
      money(c, Math.abs(p.price - q.price) * p.qty) +
      " price effect." +
      (q.qty !== p.qty ? " Quantity also changed." : "")
    );
  if (q.qty !== p.qty)
    return (
      Math.abs(q.qty - p.qty) +
      (q.qty > p.qty ? " fewer " : " additional ") +
      p.unit +
      " × " +
      money(c, p.price) +
      " per unit. Check capacity and lead time."
    );
  if (q.rev !== p.rev)
    return "Same part code does not guarantee the same drawing. Check the requested revision before releasing production.";
  if (t.flags.includes("Part identity"))
    return "Description similarity can suggest a match, but only a drawing or buyer cross-reference can establish identity.";
  if (t.flags.length)
    return "Check both source rows. Empty values, repeated codes and differences need human verification.";
  return "The seven compared fields agree. Confirm any terms, tolerances and attachments separately.";
}
function Challenge({
  t,
  r,
  update,
}: {
  t: Pair;
  r: Run;
  update: (r: Run, key: string) => void;
}) {
  const [show, setShow] = useState(false);
  const [j, select] = useState(t.p?.id ?? -1);
  const q = t.q!;
  const score = (k: number) => Math.round(r.scores[q.id][k] * 100);
  if (!t.q)
    return (
      <p>
        To pair an extra PO line, open its quote line under All lines and select
        Change match.
      </p>
    );
  return (
    <div className="challenge">
      <button
        className="link"
        aria-expanded={show}
        onClick={() => setShow(!show)}
      >
        <GitCompareArrows /> Change match <ChevronsUpDown />
      </button>
      {show && (
        <div className="picker">
          <p>
            Compare descriptions. Scores are cosine similarity, not a
            probability. Reassigning a used row unpairs its previous match and
            resets all decisions.
          </p>
          <label>
            Buyer line
            <select value={j} onChange={(e) => select(+e.target.value)}>
              <option value={-1}>No match · leave unpaired</option>
              {[...r.p]
                .sort((a, b) => score(b.id) - score(a.id))
                .map((p) => (
                  <option key={p.id} value={p.id}>
                    {r.model ? score(p.id) + "% · " : ""}Row {p.id + 2} ·{" "}
                    {p.sku} {p.name}{" "}
                    {r.links.includes(p.id) && p !== t.p ? "(in use)" : ""}
                  </option>
                ))}
            </select>
          </label>
          {j >= 0 && (
            <p>
              {r.p[j].qty} {r.p[j].unit} ·{" "}
              {money(r.input.currency, r.p[j].price)} each · Rev{" "}
              {r.p[j].rev || "—"} · {r.p[j].due}
            </p>
          )}
          <button
            disabled={j === (t.p?.id ?? -1)}
            onClick={() => {
              update(relink(r, q.id, j), q.id + "-" + (j < 0 ? "x" : j));
              setShow(false);
            }}
          >
            Apply and reset decisions
          </button>
        </div>
      )}
    </div>
  );
}
const actions = ["Query buyer", "Hold internally", "Accept change"] as const;
function Detail({
  t,
  r,
  update,
  next,
}: {
  t: Pair;
  r: Run;
  update: (r: Run, key: string) => void;
  next: () => void;
}) {
  const { q, p, flags, choice } = t,
    part = (q || p)!,
    c = r.input.currency;
  const [action, setAction] = useState<Choice["action"] | undefined>(
    choice?.action,
  );
  const [note, setNote] = useState(choice?.note || "");
  const mandatory = action && action !== "Query buyer";
  const sim =
    q && p && r.model
      ? Math.round(r.scores[q.id][p.id] * 100) + "% similarity"
      : "";
  function decide() {
    if (!action || (mandatory && !note.trim())) return;
    const updated = {
      ...r,
      end: undefined,
      choices: { ...r.choices, [t.key]: { action, note: note.trim() } },
      log: [...r.log, t.key + " · " + action],
    };
    const all = rows(updated);
    update(updated, all.find((x) => x.flags.length && !x.choice)?.key ?? t.key);
  }
  return (
    <div className="card detail">
      <div className="detailhead">
        <div>
          <div className="eyebrow">
            {part.sku || "NO SKU"} <span> / </span>{" "}
            {q ? "QUOTE ROW " + (q.id + 2) : "NO QUOTE"} <ArrowRight />{" "}
            {p ? "PO ROW " + (p.id + 2) : "NO PO"}
          </div>
          <h2>{part.name}</h2>
        </div>
        <div className="right">
          <b className={t.delta < 0 ? "red" : t.delta ? "blue" : ""}>
            {money(c, t.delta, true)}
          </b>
          <small>Line difference</small>
        </div>
      </div>
      <div className="match">
        <span>
          <Network />
          {q && p
            ? q.sku && q.sku === p.sku
              ? "Same part code"
              : "Check identity"
            : "Unpaired"}
          {sim && " · " + sim}
        </span>
        <Challenge {...{ r, t, update }} />
      </div>
      {r.input.sample && q?.sku === "RC-05" && (
        <details className="reference">
          <summary>View synthetic buyer cross-reference</summary>
          <p>
            Northstar catalog · NR-500 = supplier RC-05, retaining collar,
            revision A. Fictional evidence for the sample only.
          </p>
        </details>
      )}
      <div className="compare">
        <div className="tr thead">
          <span>Field</span>
          <span>Quote · {r.input.quote}</span>
          <span>Order · {r.input.order}</span>
        </div>
        {facts(t, c).map((f) => (
          <div
            key={f.label}
            className={
              "tr " + (f.diff && f.label !== "Line total" ? "diff" : "")
            }
          >
            <span>{f.label}</span>
            <span>{f.a}</span>
            <span>{f.b}</span>
          </div>
        ))}
      </div>
      <div className="reason">
        <CircleHelp />
        <div>{reason(r, t)}</div>
      </div>
      {flags.length ? (
        <div className="decision">
          <div className="flex between">
            <strong>Your decision</strong>
            {choice && (
              <small className="green">
                <Check />
                Saved · {choice.action}
              </small>
            )}
          </div>
          <div className="options">
            {actions.map((label, i) => {
              const Icon = [CircleHelp, PauseCircle, CircleCheck][i];
              return (
                <button
                  key={label}
                  aria-pressed={action === label}
                  onClick={() => setAction(label)}
                >
                  <Icon />
                  {label}
                </button>
              );
            })}
          </div>
          {action && (
            <label>
              <input
                aria-label="Internal note"
                placeholder={
                  mandatory
                    ? "Reason required · internal only"
                    : "Optional note · internal only"
                }
                maxLength={300}
                value={note}
                onChange={(e) => setNote(e.target.value)}
              />
            </label>
          )}
          <div className="flex between">
            <small>
              <LockKeyhole /> Nothing is sent
            </small>
            <button
              className="primary"
              disabled={
                !action ||
                (!!mandatory && !note.trim()) ||
                (choice?.action === action && choice?.note === note.trim())
              }
              onClick={decide}
            >
              Save decision <ArrowRight />
            </button>
          </div>
        </div>
      ) : (
        <div className="foot">
          <span className="green">
            <CircleCheck /> Fields match
          </span>
          <button onClick={next}>
            Next line <ArrowRight />
          </button>
        </div>
      )}
    </div>
  );
}
export function Review({
  r,
  set,
  finish,
  edit,
}: {
  r: Run;
  set: (n: Run) => void;
  finish: () => void;
  edit: () => void;
}) {
  const [selected, pick] = useState(""),
    [all, showAll] = useState(false),
    [query, search] = useState("");
  const list = rows(r),
    issues = list.filter((x) => x.flags.length),
    done = issues.filter((x) => x.choice).length;
  const active =
    list.find((x) => x.key === selected) ??
    issues.find((x) => !x.choice) ??
    issues[0] ??
    list[0];
  const displayed = (all || !issues.length ? list : issues).filter((x) =>
    [x.q?.name, x.p?.name, x.q?.sku, x.p?.sku, ...x.flags]
      .join(" ")
      .toLowerCase()
      .includes(query.toLowerCase()),
  );
  const go = (key: string) => {
    pick(key);
    if (innerWidth < 850)
      document
        .querySelector(".detail")
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
  };
  function update(n: Run, key: string) {
    set(n);
    pick(key);
    search("");
    showAll(!rows(n).find((x) => x.key === key)?.flags.length);
  }
  return (
    <>
      <div className="title">
        <div>
          <div className="flex wrap">
            <h1>{r.input.buyer}</h1>
            {r.input.sample && <em className="tag">Synthetic sample</em>}
          </div>
          <div className="sub">
            <span>{r.input.quote}</span> <ArrowRight />{" "}
            <span>{r.input.order}</span> · {r.q.length} quote lines ·{" "}
            {r.p.length} order lines{" "}
            <button className="link" onClick={edit}>
              <PencilLine /> Edit inputs
            </button>
          </div>
        </div>
        <button
          className="primary finish"
          onClick={finish}
          disabled={!ready(r)}
        >
          {!ready(r) && <LockKeyhole />} Finish review <ArrowRight />
        </button>
      </div>
      {!r.model && (
        <p role="alert" className="alert">
          AI unavailable. Using exact codes and descriptions only. Check
          unpaired rows or retry from Edit inputs.
        </p>
      )}
      <Stats r={r} />
      <div className="workspace">
        <div className="card queue">
          <div className="queuehead">
            <div className="flex between">
              <h3>Review queue</h3>
              <small>
                {done} of {issues.length} decided
              </small>
            </div>
            <div className="progress">
              <div
                style={{
                  width:
                    (issues.length ? (done / issues.length) * 100 : 100) + "%",
                }}
              />
            </div>
            <div className="tabs">
              <button
                aria-pressed={!all && !!issues.length}
                onClick={() => {
                  showAll(false);
                  search("");
                  pick("");
                }}
                disabled={!issues.length}
              >
                Flagged <b>{issues.length}</b>
              </button>
              <button
                aria-pressed={all || !issues.length}
                onClick={() => {
                  showAll(true);
                  search("");
                }}
              >
                All lines <b>{list.length}</b>
              </button>
            </div>
            {(all || issues.length > 6) && (
              <label className="search">
                <Search />
                <input
                  placeholder="Search parts or flags"
                  value={query}
                  onChange={(e) => search(e.target.value)}
                />
              </label>
            )}
          </div>
          <div className="items">
            {displayed.map((t) => {
              const part = (t.q || t.p)!,
                i = [
                  "Unit price",
                  "Quantity",
                  "Revision",
                  "Part identity",
                ].indexOf(t.flags[0]);
              const Icon =
                t.choice || !t.flags.length
                  ? CircleCheck
                  : [
                      r.input.currency === "INR"
                        ? BadgeIndianRupee
                        : BadgeDollarSign,
                      Package,
                      Files,
                      ScanSearch,
                    ][i] || ListFilter;
              return (
                <button
                  key={t.key}
                  className={"item " + (active.key === t.key ? "current" : "")}
                  onClick={() => go(t.key)}
                >
                  <span
                    className={
                      "icon col" + (t.choice || !t.flags.length ? "ok" : i)
                    }
                  >
                    <Icon />
                  </span>
                  <div>
                    <strong>{part.name}</strong>
                    <small>
                      {part.sku || "—"} ·{" "}
                      {t.choice?.action || t.flags.join(" + ") || "Matched"}
                    </small>
                  </div>
                  <b className={t.delta < 0 ? "red" : "blue"}>
                    {!!t.delta && money(r.input.currency, t.delta, true)}
                  </b>
                  <ChevronRight />
                </button>
              );
            })}
            {!displayed.length && <p>No matching lines.</p>}
          </div>
          <div className="queuefoot">
            <span className="dot" />{" "}
            {r.model ? "MiniLM on device" : "Exact matching"} ·{" "}
            {(r.ms / 1000).toFixed(2)} s
          </div>
        </div>
        <Detail
          key={active.key}
          t={active}
          r={r}
          update={update}
          next={() => go(list[(list.indexOf(active) + 1) % list.length].key)}
        />
      </div>
      {ready(r) && (
        <div className="foot finished">
          <strong>
            <CircleCheck /> Ready for your final check
          </strong>
          <button className="primary" onClick={finish}>
            Create record <ArrowRight />
          </button>
        </div>
      )}
    </>
  );
}
