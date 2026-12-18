import { useState } from "react";
import { createRoot } from "react-dom/client";
import { embed } from "./ai";
import data from "./data/sources.json";
import "./style.css";
import { Search } from "lucide-react";
const topics = {
  E: "Event",
  W: "Winners",
  P: "Problem",
  T: "Timing",
  C: "Competition",
  R: "Failures",
  A: "Alternatives",
  M: "Model",
};
let corpus: number[][] | undefined;
function Evidence() {
  const [q, query] = useState(""),
    [filter, choose] = useState(""),
    [scores, rank] = useState<number[]>([]),
    [status, msg] = useState(""),
    [busy, wait] = useState(false),
    [family, group] = useState("");
  const view = data
    .filter(
      (x) =>
        x.claims.includes(filter) &&
        (!family || x.family === family) &&
        (scores.length ||
          [x.title, x.finding, x.family, x.category]
            .join(" ")
            .toLowerCase()
            .includes(q.trim().toLowerCase())),
    )
    .sort((a, b) => (scores[b.id - 1] || 0) - (scores[a.id - 1] || 0));
  async function find() {
    wait(true);
    msg("Encoding the abstracts locally…");
    try {
      corpus ??= (await embed(data.map((x) => x.title + " " + x.finding))).out;
      const v = (await embed([q])).out[0];
      rank(corpus.map((a) => a.reduce((s, n, i) => s + n * v[i], 0)));
      msg("Ranked by wording similarity. Scores do not indicate reliability.");
    } catch {
      msg("Model unavailable. Using exact text filtering.");
    } finally {
      wait(false);
    }
  }
  return (
    <main style={{ maxWidth: 920, paddingBottom: 50 }}>
      <div className="title">
        <div className="brand">
          <img src="./mark.svg" alt="" />
          OrderLens
        </div>
        <a href="./">Order review</a>
      </div>
      <h1>Research evidence</h1>
      <p>
        44 curated records · 18 December 2026. Search public-source notes and
        inspect the underlying references. Source links open external sites. The
        ranking model runs on this device.
      </p>
      <form
        className="card pad"
        onSubmit={(e) => {
          e.preventDefault();
          find();
        }}
      >
        <label>
          Filter as you type or rank by meaning
          <input
            type="search"
            disabled={busy}
            value={q}
            maxLength={200}
            onChange={(e) => {
              query(e.target.value);
              rank([]);
              msg("");
            }}
            placeholder="e.g. time spent checking orders"
          />
        </label>
        <div className="two">
          <label>
            Claim
            <select value={filter} onChange={(e) => choose(e.target.value)}>
              <option value="">All claims</option>
              {Object.entries(topics).map(([k, v]) => (
                <option key={k} value={k}>
                  {v}
                </option>
              ))}
            </select>
          </label>
          <label>
            Source family
            <select value={family} onChange={(e) => group(e.target.value)}>
              <option value="">All families</option>
              {[...new Set(data.map((x) => x.family))].sort().map((k) => (
                <option key={k}>{k}</option>
              ))}
            </select>
          </label>
        </div>
        <div className="flex wrap">
          <button disabled={!q.trim() || busy} className="primary">
            <Search />
            Rank by meaning
          </button>
          <small role="status">{status}</small>
        </div>
      </form>
      <p>
        {view.length} records · {new Set(view.map((x) => x.family)).size} source
        families. Shared origins and correlated claims can remain.
      </p>
      {view.map((x) => (
        <div className="card pad" key={x.id} style={{ marginBottom: 10 }}>
          <small>
            #{x.id} · {x.category} · {x.family}{" "}
            {scores.length > 0 && " · cosine " + scores[x.id - 1].toFixed(2)}
          </small>
          <h3 style={{ marginTop: 7 }}>
            <a href={x.url} rel="noreferrer" target="_blank">
              {x.title} ↗
            </a>
          </h3>
          <p>{x.finding}</p>
          <div className="flex wrap">
            {x.claims.split(" ").map((k) => (
              <button
                className="link"
                key={k}
                onClick={() => {
                  choose(k);
                  window.scrollTo(0, 0);
                }}
              >
                {topics[k as keyof typeof topics]}
              </button>
            ))}
          </div>
        </div>
      ))}
    </main>
  );
}
createRoot(document.getElementById("root")!).render(<Evidence />);
