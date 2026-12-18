import { useState } from "react";
import Papa from "papaparse";
import {
  Upload,
  ArrowRight,
  CheckCircle2,
  LockKeyhole,
  FileSpreadsheet,
  FlaskConical,
  FileText,
} from "lucide-react";
import { parse, money, total, type Input } from "./engine";
import a from "./data/quote.csv?raw";
import b from "./data/order.csv?raw";
export const example: Input = {
  buyer: "Northstar Robotics",
  order: "PO-4821",
  quote: "QT-1048",
  currency: "INR",
  a,
  b,
  sample: true,
  baseline: 8,
};
const empty: Input = {
  buyer: "",
  order: "",
  quote: "",
  currency: "INR",
  a: "",
  b: "",
  sample: false,
  baseline: 0,
};
async function read(file: File) {
  if (file.size > 1024 * 1024) throw Error("Use a file smaller than 1 MB.");
  if (/\.xlsx$/i.test(file.name)) {
    const { default: readXlsx } = await import("read-excel-file/browser");
    const sheets = await readXlsx(file);
    if (sheets.length !== 1)
      throw Error(
        "Export the intended worksheet as a CSV or a single-sheet workbook.",
      );
    return Papa.unparse(
      sheets[0].data.map((row) =>
        row.map((x) =>
          x instanceof Date ? x.toISOString().slice(0, 10) : (x ?? ""),
        ),
      ),
    );
  }
  if (!/\.(csv|tsv|txt)$/i.test(file.name))
    throw Error("Use CSV, TSV, TXT or XLSX.");
  return file.text();
}
function TableInput({
  title,
  k,
  d,
  change,
}: {
  title: string;
  k: "a" | "b";
  d: Input;
  change: (p: Partial<Input>) => void;
}) {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  let note = "",
    bad = "";
  try {
    let list = parse(d[k], d.currency);
    note = list.length + " lines · " + money(d.currency, total(list));
  } catch (e) {
    bad = (e as Error).message;
  }
  async function load(file?: File) {
    if (!file) return;
    setBusy(true);
    setError("");
    change({ [k]: "" });
    try {
      change({ [k]: await read(file) });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <div className="import">
      <div className="flex between">
        <strong>
          <FileSpreadsheet />
          {title}
        </strong>
        <label className="upload">
          <Upload /> Choose file
          <input
            aria-label={title + " file"}
            type="file"
            accept=".csv,.tsv,.txt,.xlsx"
            disabled={busy}
            onChange={(e) => {
              load(e.target.files?.[0]);
              e.target.value = "";
            }}
          />
        </label>
      </div>
      <textarea
        aria-label={title + " data"}
        required
        disabled={busy}
        spellCheck={false}
        value={d[k]}
        onChange={(e) => {
          setError("");
          change({ [k]: e.target.value });
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => {
          if (e.dataTransfer.files.length) {
            e.preventDefault();
            load(e.dataTransfer.files[0]);
          }
        }}
        placeholder={
          "Drop a file or paste a table here\n\nSKU,Description,Qty,Unit,Unit price,Revision,Delivery\nA-1,Steel plate,20,pcs,40,B,2027-02-02"
        }
      />
      {busy ? (
        "Reading…"
      ) : error || (d[k] && bad) ? (
        <small className="red">{error || bad}</small>
      ) : note ? (
        <small className="green">
          <CheckCircle2 /> {note}
        </small>
      ) : (
        <small>CSV, TSV or single-sheet XLSX</small>
      )}
    </div>
  );
}
export function Import({
  current,
  run,
}: {
  current?: Input;
  run: (i: Input, start: number) => void;
}) {
  const [d, set] = useState<Input>(current || empty),
    [err, setErr] = useState("");
  const [start, setStart] = useState(Date.now);
  const change = (p: Partial<Input>) => {
    setErr("");
    set((v) => ({ ...v, ...p }));
  };
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        try {
          if (![d.buyer, d.quote, d.order].every((x) => x.trim()))
            throw Error("Fill in the buyer and both document references.");
          parse(d.a, d.currency);
          parse(d.b, d.currency);
          run(
            {
              ...d,
              sample:
                d.sample &&
                d.a === a &&
                d.b === b &&
                d.buyer === example.buyer &&
                d.order === example.order &&
                d.quote === example.quote &&
                d.currency === example.currency,
            },
            start,
          );
        } catch (e) {
          setErr((e as Error).message);
        }
      }}
    >
      <p>
        Compare your issued quote with the buyer’s purchase order. Use trusted
        files and verify both subtotals before running.
      </p>
      <div className="flex wrap">
        <button
          type="button"
          onClick={() => {
            set(example);
            setStart(Date.now());
            setErr("");
          }}
        >
          <FlaskConical /> Load sample
        </button>
        <button
          type="button"
          onClick={() => {
            set(empty);
            setStart(Date.now());
            setErr("");
          }}
        >
          <FileText /> Clear inputs
        </button>
        <a download href="./quote.csv">
          CSV template
        </a>
        {d.sample && <span className="tag">Synthetic data</span>}
      </div>
      <div className="fields">
        {(
          [
            ["buyer", "Buyer", "Buyer name"],
            ["quote", "Your quote", "QT-1048"],
            ["order", "Purchase order", "PO-4821"],
          ] as const
        ).map(([k, label, ph]) => (
          <label key={k}>
            {label}
            <input
              required
              maxLength={70}
              value={d[k]}
              onChange={(e) => change({ [k]: e.target.value })}
              placeholder={ph}
            />
          </label>
        ))}
        <label>
          Currency
          <select
            value={d.currency}
            onChange={(e) => change({ currency: e.target.value })}
          >
            {["INR", "USD", "EUR", "GBP", "CAD", "AUD", "SGD", "AED"].map(
              (c) => (
                <option key={c}>{c}</option>
              ),
            )}
          </select>
        </label>
      </div>
      <div className="two">
        {(["a", "b"] as const).map((k, i) => (
          <TableInput
            key={k}
            title={i ? "Buyer PO" : "Your quote"}
            {...{ k, d, change }}
          />
        ))}
      </div>
      <details>
        <summary>Column guide and limits</summary>
        <p>
          Include Description, Qty (positive whole numbers) and Unit price
          (plain decimal, up to two places). Add SKU, Unit, Revision and
          Delivery for stronger checks. Use identical date formats and one
          currency. Exclude tax and freight. If present, Currency must match
          your selection. Other columns are ignored. Up to 100 lines per table.
          Compare both source documents yourself for fields outside this list.
        </p>
      </details>
      <label className="baseline">
        Manual review minutes (optional)
        <input
          type="number"
          min="0"
          max="1440"
          step="0.1"
          value={d.baseline || ""}
          placeholder="Unknown"
          onChange={(e) => change({ baseline: +e.target.value })}
        />
      </label>
      {err && (
        <p role="alert" className="red">
          {err}
        </p>
      )}
      <div className="foot">
        <small>
          <LockKeyhole /> Runs on this device
        </small>
        <button className="primary">
          Compare documents <ArrowRight />
        </button>
      </div>
    </form>
  );
}
