import { useState, useEffect, useRef, type ReactNode } from "react";
import { createRoot } from "react-dom/client";
import {
  Plus,
  ScanLine,
  History,
  BookOpen,
  LockKeyhole,
  Bookmark,
  X,
  Download,
  Check,
  Copy,
  ArrowLeft,
  Trash2,
  FileCheck,
  LoaderCircle,
  ShieldCheck,
  Clock3,
  FileJson,
  RotateCcw,
} from "lucide-react";
import { analyze } from "./ai";
import { draft, ready, rows, money, type Run, type Input } from "./engine";
import { example, Import } from "./input";
import { Review } from "./review";
import "./style.css";
function Modal({
  title,
  close,
  children,
  wide = false,
}: {
  title: string;
  close: () => void;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog ref={ref} onCancel={close} className={wide ? "wide" : ""}>
      <div className="modalhead">
        <h2>{title}</h2>
        <button className="plain" aria-label="Close" onClick={close}>
          <X />
        </button>
      </div>
      {children}
    </dialog>
  );
}
function download(name: string, value: string) {
  const a = document.createElement("a"),
    url = URL.createObjectURL(
      new Blob([value], { type: "text/plain;charset=utf-8" }),
    );
  a.href = url;
  a.download = name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
}
function Final({ r, back }: { r: Run; back: () => void }) {
  const [copy, setCopy] = useState(false),
    [error, err] = useState(false),
    [message, edit] = useState(() => draft(r));
  const decisions = rows(r).filter((x) => x.flags.length);
  const time = (r.end! - r.start) / 60000,
    diff = r.input.baseline - time;
  const audit = {
    ...r,
    reviewedAt: new Date(r.end!).toISOString(),
    version: 1,
    amountUnits: "hundredths of " + r.input.currency,
    lines: rows(r),
    buyerDraft: message,
  };
  return (
    <>
      <div className="title">
        <div>
          <button className="link" onClick={back}>
            <ArrowLeft /> Reopen review
          </button>
          <h1>Review complete</h1>
          <p>
            {r.input.buyer} · {r.input.order}{" "}
            {r.input.sample && "· Synthetic sample"}
          </p>
        </div>
        <button
          onClick={() =>
            download("OrderLens-audit.json", JSON.stringify(audit, null, 2))
          }
        >
          <FileJson /> Download private audit
        </button>
      </div>
      <div className="two final">
        <section className="card pad">
          <h2>Decision record</h2>
          <p>
            {r.q.length} quote lines · {r.p.length} buyer lines ·{" "}
            {decisions.length} decisions
          </p>
          {decisions.map((t) => (
            <div key={t.key} className="record">
              <strong>{(t.q || t.p)!.name}</strong>
              <small>
                {t.flags.join(", ")} · {money(r.input.currency, t.delta, true)}
              </small>
              <span>{t.choice!.action}</span>
              <p>{t.choice!.note}</p>
            </div>
          ))}
          <div className="reason">
            <Clock3 />
            <div>
              <b>
                {Math.floor(time)} min {Math.floor(time * 60) % 60} s elapsed
              </b>
              <br />
              {r.input.baseline
                ? Math.abs(diff).toFixed(1) +
                  " min " +
                  (diff >= 0 ? "under" : "over") +
                  " the " +
                  r.input.baseline +
                  " min manual estimate."
                : "No manual baseline supplied."}{" "}
              Includes idle time since starting inputs. Excludes draft edits.
            </div>
          </div>
          <details>
            <summary>Run details</summary>
            <p>
              {r.model
                ? "MiniLM · " +
                  r.tokens +
                  " input tokens · " +
                  Math.ceil((r.q.length + r.p.length) / 12) +
                  " local batches"
                : "Exact fallback"}{" "}
              · {r.ms} ms · 0 API calls
            </p>
            {r.log.map((s, i) => (
              <p key={i}>{s}</p>
            ))}
          </details>
        </section>
        <section className="card pad">
          <h2>Buyer draft</h2>
          <p>
            Only lines marked “Query buyer” are included. Notes and holds stay
            in your private audit.
          </p>
          {draft(r) ? (
            <>
              <textarea
                aria-label="Buyer draft"
                value={message}
                onChange={(e) => {
                  edit(e.target.value);
                  setCopy(false);
                }}
              />
              <div className="flex wrap">
                <button
                  disabled={!message.trim()}
                  className="primary"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(message);
                      setCopy(true);
                    } catch {
                      err(true);
                    }
                  }}
                >
                  {copy ? <Check /> : <Copy />}
                  {copy ? "Copied" : "Copy draft"}
                </button>
                <button
                  disabled={!message.trim()}
                  onClick={() => download("OrderLens-draft.txt", message)}
                >
                  <Download /> Save text
                </button>
              </div>
              {error && <p>Select the draft and copy it manually.</p>}
            </>
          ) : (
            <div className="reason">
              No buyer questions selected. No email was drafted.
            </div>
          )}
          <p>
            <ShieldCheck /> Nothing was sent or accepted. Resolve any holds
            before committing to the order.
          </p>
        </section>
      </div>
    </>
  );
}
function Help() {
  return (
    <div className="help">
      <p>
        Check a buyer’s purchase order against the quote you sent. You control
        what gets questioned, held or accepted internally.
      </p>
      <h3>1. Bring two tables</h3>
      <p>
        Click New review. Paste from a spreadsheet or import a CSV, TSV or
        single-sheet XLSX. Check the parsed counts, currency and totals. Use
        only authorized data.
      </p>
      <h3>2. Check the matches</h3>
      <p>
        Unique part codes pair first. Remaining lines pair by exact description
        or MiniLM similarity (at least 53%). The score measures wording, never
        certainty. Use Change match to correct it. Check All lines for
        omissions. Row numbers include the header and skip blank lines.
      </p>
      <h3>3. Inspect the differences</h3>
      <p>
        Absolute line changes add up the sizes of changes regardless of
        direction, including unmatched lines. This number is sensitive to
        pairings. It does not measure lost margin. Tax, freight, drawings,
        payment terms and attachments are outside the check.
      </p>
      <h3>4. Make the call</h3>
      <p>
        Choose Query buyer, Hold internally or Accept change for every flag.
        Finish review to see the editable buyer draft and a private JSON audit.
        This app cannot send messages or approve purchases.
      </p>
      <h3>Privacy and timing</h3>
      <p>
        Inference runs locally. Save stores an unencrypted snapshot in this
        browser until deleted. Draft edits are only retained through your
        downloads. Elapsed time includes breaks and uses your computer clock.
      </p>
      <div className="flex wrap">
        <a href="./quote.csv" download>
          Sample quote
        </a>
        <a href="./order.csv" download>
          Sample PO
        </a>
        <a href="./evidence.html" target="_blank" rel="noreferrer">
          Research ↗
        </a>
        <a href="./pitch.html" target="_blank" rel="noreferrer">
          Project pitch ↗
        </a>
      </div>
    </div>
  );
}
const storage = "orderlens:v1";
type Entry = { at: number; r: Run };
function history(): Entry[] {
  try {
    return JSON.parse(localStorage.getItem(storage) || "[]");
  } catch {
    return [];
  }
}
type Page = "new" | "edit" | "help" | "history" | "finish" | "clear" | "";
function App() {
  const [r, set] = useState<Run>(),
    [page, open] = useState<Page>(""),
    [busy, wait] = useState(true),
    [error, err] = useState(""),
    [saved, store] = useState(history),
    [info, say] = useState(""),
    [verified, verify] = useState(false);
  const close = () => {
    open("");
    verify(false);
  };
  async function run(input: Input, start: number) {
    close();
    wait(true);
    err("");
    try {
      set(await analyze(input, start));
    } catch (e) {
      err((e as Error).message);
    } finally {
      wait(false);
      window.scrollTo(0, 0);
    }
  }
  useEffect(() => {
    run(example, Date.now());
  }, []);
  useEffect(() => {
    let t = setTimeout(() => say(""), 3200);
    return () => clearTimeout(t);
  }, [info]);
  function persist(entries: Entry[]) {
    try {
      localStorage.setItem(storage, JSON.stringify(entries));
      store(entries);
      return true;
    } catch {
      say("Storage unavailable or full. Remove a snapshot and retry.");
      return false;
    }
  }
  function save() {
    if (r && persist([{ r, at: Date.now() }, ...saved]))
      say("Snapshot saved on this device");
  }
  const leave = () => {
    close();
    window.scrollTo(0, 0);
  };
  return (
    <>
      <header>
        <nav>
          <div className="brand">
            <img src="./mark.svg" alt="" />
            OrderLens
          </div>
          <div className="navlinks">
            <button
              className="active"
              onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            >
              <ScanLine />
              Review
            </button>
            <button disabled={busy} onClick={() => open("history")}>
              <History />
              Saved{saved.length ? " (" + saved.length + ")" : ""}
            </button>
            <button onClick={() => open("help")}>
              <BookOpen />
              Guide
            </button>
          </div>
          <div className="navright">
            <span className="local">
              <LockKeyhole />
              Local only
            </span>
            {r && !busy && (
              <button
                title="Save an unencrypted snapshot in this browser"
                className="save"
                onClick={save}
              >
                <Bookmark /> Save
              </button>
            )}
            <button
              disabled={busy}
              className="primary"
              onClick={() => open("new")}
            >
              <Plus /> New review
            </button>
          </div>
        </nav>
      </header>
      <main>
        {busy ? (
          <div className="loading">
            <LoaderCircle className="spin" />
            <h2>Matching parts on this device…</h2>
            <p>Comparing descriptions and checking each line.</p>
          </div>
        ) : error ? (
          <p className="red">{error}</p>
        ) : r && r.end && ready(r) ? (
          <Final
            r={r}
            back={() => {
              set({ ...r, end: undefined });
              leave();
            }}
          />
        ) : r ? (
          <Review
            key={r.start}
            r={r}
            set={set}
            finish={() => open("finish")}
            edit={() => open("edit")}
          />
        ) : null}
        {!busy && (
          <footer>
            <span>OrderLens · Local workspace</span>
            <button className="link" onClick={() => open("clear")}>
              <RotateCcw /> Clear workspace
            </button>
          </footer>
        )}
      </main>
      {(page === "new" || page === "edit") && (
        <Modal
          title={page === "new" ? "New review" : "Edit source tables"}
          close={close}
          wide
        >
          {r && (
            <small>
              Comparing replaces this review. Save a snapshot first to keep your
              decisions.
            </small>
          )}
          <Import run={run} current={page === "edit" ? r?.input : undefined} />
        </Modal>
      )}
      {page === "history" && (
        <Modal title="Saved reviews" close={close}>
          <p>
            Snapshots remain unencrypted in this browser. Opening one replaces
            the active review.
          </p>
          {!saved.length && (
            <p>No snapshots yet. Use Save to keep a review on this device.</p>
          )}
          {saved.map(({ at, r: n }, i) => (
            <div key={i} className="foot">
              <div>
                <strong>{n.input.buyer}</strong>
                <small>
                  {n.input.order} · {new Date(at).toLocaleString()}
                </small>
              </div>
              <button
                onClick={() => {
                  set({ ...n });
                  leave();
                }}
              >
                Open
              </button>
              <button
                aria-label="Delete snapshot"
                onClick={() => {
                  if (confirm("Delete this saved snapshot?"))
                    persist(saved.filter((_, id) => id !== i));
                }}
              >
                <Trash2 />
              </button>
            </div>
          ))}
        </Modal>
      )}
      {page === "help" && (
        <Modal title="How OrderLens works" close={close}>
          <Help />
        </Modal>
      )}
      {page === "finish" && r && (
        <Modal title="Final founder check" close={close}>
          <p>
            Review the decisions for {r.input.order}. Only buyer questions will
            appear in the draft.
          </p>
          {rows(r)
            .filter((t) => t.flags.length)
            .map((t) => (
              <div className="foot" key={t.key}>
                <strong>{(t.q || t.p)!.name}</strong>
                <span>{t.choice?.action}</span>
              </div>
            ))}
          <label className="confirm">
            <input
              type="checkbox"
              checked={verified}
              onChange={(e) => verify(e.target.checked)}
            />
            I checked the source rows and decisions. This records my review and
            does not authorize production.
          </label>
          <div className="foot">
            <button onClick={close}>Go back</button>
            <button
              className="primary"
              disabled={!verified || !ready(r)}
              onClick={() => {
                set({ ...r, end: Date.now() });
                leave();
              }}
            >
              <FileCheck /> Create record
            </button>
          </div>
        </Modal>
      )}
      {page === "clear" && (
        <Modal title="Clear active review?" close={close}>
          <p>
            Unsaved changes will be discarded. Saved snapshots are kept until
            deleted from Saved.
          </p>
          <button className="primary" onClick={() => run(example, Date.now())}>
            Return to sample
          </button>
        </Modal>
      )}
      {info && (
        <div className="toast" role="status">
          {info}
        </div>
      )}
    </>
  );
}
createRoot(document.getElementById("root")!).render(<App />);
