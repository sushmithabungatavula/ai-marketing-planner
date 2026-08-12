import { useState, useEffect, useRef } from "react";
import { Sparkles, ListChecks, Users, Save, Trash2, Loader2, AlertCircle, ChevronRight, Radio, Archive } from "lucide-react";

const STATUS_COLOR = {
  "not started": "#64748B",
  "in progress": "#5EEAD4",
  "blocked": "#FB7185",
  "done": "#34D399",
};

const EXAMPLES = [
  "Launch a back-to-school email campaign for our K-12 tutoring product, targeting parents, ready to send in 3 weeks.",
  "Plan a product-hands webinar for our new API tier aimed at developer leads, with a landing page and follow-up nurture sequence.",
  "Coordinate a regional trade show presence for our Q4 hardware launch, including booth assets and a press briefing.",
];

function uid() {
  return Math.random().toString(36).slice(2, 9);
}

function daysBetween(a, b) {
  return Math.max(1, Math.round((new Date(b) - new Date(a)) / 86400000));
}

async function callClaude(requirement) {
  const system = `You are the planning engine inside a marketing operations platform. Convert a natural-language business requirement into a structured campaign plan.

Respond with ONLY valid JSON, no markdown fences, no preamble. Schema:
{
  "campaignName": string,
  "objective": string (one sentence),
  "audience": string (one short phrase),
  "startDate": "YYYY-MM-DD",
  "endDate": "YYYY-MM-DD",
  "tasks": [
    { "title": string, "owner": string (a role, e.g. "Content Lead"), "start": "YYYY-MM-DD", "end": "YYYY-MM-DD", "status": "not started" }
  ],
  "stakeholderSummary": string (2-3 sentences, written for a busy stakeholder, plain language, no jargon)
}

Base all dates on today, ${new Date().toISOString().slice(0, 10)}. Produce 5-8 tasks in a realistic sequence with sensible overlaps. Keep owner values to short role titles, not names.`;

  const response = await fetch("https://api.anthropic.com/v1/messages", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      model: "claude-sonnet-4-6",
      max_tokens: 1500,
      system,
      messages: [{ role: "user", content: requirement }],
    }),
  });

  if (!response.ok) throw new Error("Planning engine request failed.");
  const data = await response.json();
  const text = (data.content || []).map((b) => b.text || "").join("\n");
  const cleaned = text.replace(/```json|```/g, "").trim();
  return JSON.parse(cleaned);
}

function TimelineRail({ tasks, startDate, endDate }) {
  const totalDays = daysBetween(startDate, endDate);
  return (
    <div className="rail">
      <div className="rail-scale">
        <span>{startDate}</span>
        <span>{endDate}</span>
      </div>
      <div className="rail-track">
        {tasks.map((t) => {
          const left = (daysBetween(startDate, t.start) - 1) / totalDays * 100;
          const width = Math.max(3, daysBetween(t.start, t.end) / totalDays * 100);
          return (
            <div
              key={t.id}
              className="rail-bar"
              style={{
                left: `${left}%`,
                width: `${width}%`,
                background: STATUS_COLOR[t.status] || "#64748B",
              }}
              title={`${t.title}: ${t.start} to ${t.end}`}
            />
          );
        })}
      </div>
      <style>{`
        .rail { margin-top: 4px; }
        .rail-scale { display: flex; justify-content: space-between; font-family: 'JetBrains Mono', monospace; font-size: 11px; color: #64748B; margin-bottom: 6px; }
        .rail-track { position: relative; height: ${tasks.length * 22 + 8}px; background: #0F1720; border: 1px solid #223042; border-radius: 4px; }
        .rail-bar { position: absolute; height: 14px; border-radius: 3px; opacity: 0.9; }
      `}</style>
    </div>
  );
}

export default function MarketingPlanner() {
  const [requirement, setRequirement] = useState("");
  const [plan, setPlan] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [saved, setSaved] = useState([]);
  const [savedLoaded, setSavedLoaded] = useState(false);
  const [savingId, setSavingId] = useState(null);
  const textareaRef = useRef(null);

  useEffect(() => {
    (async () => {
      try {
        const result = await window.storage.list("plan:");
        if (result && result.keys && result.keys.length) {
          const entries = await Promise.all(
            result.keys.map(async (k) => {
              try {
                const r = await window.storage.get(k);
                return r ? JSON.parse(r.value) : null;
              } catch {
                return null;
              }
            })
          );
          setSaved(entries.filter(Boolean).sort((a, b) => b.savedAt - a.savedAt));
        }
      } catch {
        // no saved plans yet
      } finally {
        setSavedLoaded(true);
      }
    })();
  }, []);

  async function handleGenerate() {
    if (!requirement.trim()) return;
    setLoading(true);
    setError("");
    setPlan(null);
    try {
      const result = await callClaude(requirement.trim());
      const tasks = (result.tasks || []).map((t) => ({ ...t, id: uid(), status: t.status || "not started" }));
      setPlan({ ...result, tasks, id: uid() });
    } catch (e) {
      setError("Could not generate a plan. Try rephrasing the requirement, or try again.");
    } finally {
      setLoading(false);
    }
  }

  async function handleSave() {
    if (!plan) return;
    setSavingId(plan.id);
    const record = { ...plan, savedAt: Date.now() };
    try {
      await window.storage.set(`plan:${plan.id}`, JSON.stringify(record), false);
      setSaved((prev) => [record, ...prev.filter((p) => p.id !== plan.id)]);
    } catch {
      setError("Could not save this plan. Try again.");
    } finally {
      setSavingId(null);
    }
  }

  async function handleDelete(id) {
    try {
      await window.storage.delete(`plan:${id}`);
      setSaved((prev) => prev.filter((p) => p.id !== id));
    } catch {
      // ignore
    }
  }

  function loadSaved(record) {
    setPlan(record);
    setRequirement("");
    setError("");
  }

  function updateTaskStatus(taskId, status) {
    setPlan((prev) => ({
      ...prev,
      tasks: prev.tasks.map((t) => (t.id === taskId ? { ...t, status } : t)),
    }));
  }

  return (
    <div className="app">
      <header className="hero">
        <div className="hero-badge">
          <Radio size={13} />
          <span>PLANNING ENGINE ONLINE</span>
        </div>
        <h1>Marketing Ops Control</h1>
        <p>Describe what you need in plain language. Get a campaign plan, task assignments, a timeline, and a stakeholder-ready summary.</p>
      </header>

      <section className="input-panel">
        <label htmlFor="req">Business requirement</label>
        <textarea
          id="req"
          ref={textareaRef}
          value={requirement}
          onChange={(e) => setRequirement(e.target.value)}
          placeholder="e.g. Launch a spring promo campaign for our loyalty app, targeting existing customers, live in 4 weeks."
          rows={4}
        />
        <div className="examples">
          {EXAMPLES.map((ex, i) => (
            <button key={i} className="chip" onClick={() => setRequirement(ex)}>
              {ex.slice(0, 46)}...
            </button>
          ))}
        </div>
        <button className="generate-btn" onClick={handleGenerate} disabled={loading || !requirement.trim()}>
          {loading ? <Loader2 size={16} className="spin" /> : <Sparkles size={16} />}
          {loading ? "Generating plan" : "Generate plan"}
        </button>
        {error && (
          <div className="error">
            <AlertCircle size={14} />
            <span>{error}</span>
          </div>
        )}
      </section>

      {plan && (
        <section className="plan">
          <div className="plan-header">
            <div>
              <h2>{plan.campaignName}</h2>
              <p className="objective">{plan.objective}</p>
            </div>
            <button className="save-btn" onClick={handleSave} disabled={savingId === plan.id}>
              {savingId === plan.id ? <Loader2 size={14} className="spin" /> : <Save size={14} />}
              Save plan
            </button>
          </div>

          <div className="meta-row">
            <div className="meta-item">
              <Users size={13} />
              <span>{plan.audience}</span>
            </div>
            <div className="meta-item mono">
              {plan.startDate} → {plan.endDate}
            </div>
          </div>

          <div className="card">
            <h3><ListChecks size={14} /> Timeline</h3>
            <TimelineRail tasks={plan.tasks} startDate={plan.startDate} endDate={plan.endDate} />
          </div>

          <div className="card">
            <h3><ListChecks size={14} /> Tasks</h3>
            <table>
              <thead>
                <tr><th>Task</th><th>Owner</th><th>Window</th><th>Status</th></tr>
              </thead>
              <tbody>
                {plan.tasks.map((t) => (
                  <tr key={t.id}>
                    <td>{t.title}</td>
                    <td className="mono">{t.owner}</td>
                    <td className="mono">{t.start} - {t.end}</td>
                    <td>
                      <select
                        value={t.status}
                        onChange={(e) => updateTaskStatus(t.id, e.target.value)}
                        style={{ color: STATUS_COLOR[t.status] }}
                      >
                        {Object.keys(STATUS_COLOR).map((s) => (
                          <option key={s} value={s}>{s}</option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="card">
            <h3><Users size={14} /> Stakeholder summary</h3>
            <p className="summary">{plan.stakeholderSummary}</p>
          </div>
        </section>
      )}

      {savedLoaded && saved.length > 0 && (
        <section className="saved">
          <h3><Archive size={14} /> Saved plans</h3>
          <div className="saved-list">
            {saved.map((p) => (
              <div key={p.id} className="saved-item">
                <button className="saved-link" onClick={() => loadSaved(p)}>
                  <ChevronRight size={13} />
                  <span>{p.campaignName}</span>
                  <span className="mono muted">{p.startDate}</span>
                </button>
                <button className="delete-btn" onClick={() => handleDelete(p.id)}>
                  <Trash2 size={13} />
                </button>
              </div>
            ))}
          </div>
        </section>
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');

        * { box-sizing: border-box; }
        .app {
          background: #0B131C;
          color: #E2E8F0;
          font-family: 'Inter', sans-serif;
          min-height: 100vh;
          padding: 28px 20px 60px;
          max-width: 760px;
          margin: 0 auto;
        }
        .mono { font-family: 'JetBrains Mono', monospace; font-size: 12px; }
        .muted { color: #64748B; }

        .hero-badge {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          font-family: 'JetBrains Mono', monospace;
          font-size: 11px;
          letter-spacing: 0.08em;
          color: #5EEAD4;
          background: rgba(94, 234, 212, 0.08);
          border: 1px solid rgba(94, 234, 212, 0.25);
          padding: 4px 10px;
          border-radius: 20px;
          margin-bottom: 14px;
        }
        .hero h1 {
          font-family: 'Space Grotesk', sans-serif;
          font-size: 32px;
          font-weight: 700;
          margin: 0 0 8px;
          letter-spacing: -0.01em;
        }
        .hero p {
          color: #94A3B8;
          font-size: 14.5px;
          line-height: 1.6;
          margin: 0 0 28px;
          max-width: 480px;
        }

        .input-panel {
          background: #121D28;
          border: 1px solid #223042;
          border-radius: 10px;
          padding: 18px;
          margin-bottom: 24px;
        }
        .input-panel label {
          display: block;
          font-size: 12px;
          font-weight: 600;
          color: #94A3B8;
          margin-bottom: 8px;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        textarea {
          width: 100%;
          background: #0B131C;
          border: 1px solid #223042;
          border-radius: 6px;
          color: #E2E8F0;
          font-family: 'Inter', sans-serif;
          font-size: 14px;
          padding: 12px;
          resize: vertical;
          outline: none;
        }
        textarea:focus { border-color: #5EEAD4; }
        .examples { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 4px; }
        .chip {
          background: #0F1A24;
          border: 1px solid #223042;
          color: #64748B;
          font-size: 11.5px;
          padding: 5px 9px;
          border-radius: 5px;
          cursor: pointer;
          text-align: left;
        }
        .chip:hover { border-color: #5EEAD4; color: #5EEAD4; }

        .generate-btn {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          background: #5EEAD4;
          color: #0B131C;
          font-weight: 600;
          font-size: 13.5px;
          border: none;
          border-radius: 7px;
          padding: 10px 16px;
          margin-top: 12px;
          cursor: pointer;
        }
        .generate-btn:disabled { opacity: 0.5; cursor: not-allowed; }
        .spin { animation: spin 0.8s linear infinite; }
        @keyframes spin { to { transform: rotate(360deg); } }

        .error {
          display: flex;
          align-items: center;
          gap: 6px;
          color: #FB7185;
          font-size: 12.5px;
          margin-top: 10px;
        }

        .plan-header {
          display: flex;
          justify-content: space-between;
          align-items: flex-start;
          gap: 12px;
          margin-bottom: 10px;
        }
        .plan-header h2 {
          font-family: 'Space Grotesk', sans-serif;
          font-size: 22px;
          margin: 0 0 4px;
        }
        .objective { color: #94A3B8; font-size: 13.5px; margin: 0; max-width: 460px; }
        .save-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          background: transparent;
          border: 1px solid #5EEAD4;
          color: #5EEAD4;
          font-size: 12.5px;
          font-weight: 600;
          padding: 7px 12px;
          border-radius: 6px;
          cursor: pointer;
          flex-shrink: 0;
        }
        .save-btn:disabled { opacity: 0.6; cursor: not-allowed; }

        .meta-row { display: flex; gap: 16px; margin-bottom: 18px; }
        .meta-item { display: flex; align-items: center; gap: 6px; font-size: 12.5px; color: #94A3B8; }

        .card {
          background: #121D28;
          border: 1px solid #223042;
          border-radius: 10px;
          padding: 16px;
          margin-bottom: 14px;
        }
        .card h3 {
          display: flex;
          align-items: center;
          gap: 6px;
          font-family: 'Space Grotesk', sans-serif;
          font-size: 13px;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: #5EEAD4;
          margin: 0 0 12px;
        }

        table { width: 100%; border-collapse: collapse; }
        th { text-align: left; font-size: 11px; color: #64748B; text-transform: uppercase; letter-spacing: 0.03em; padding-bottom: 8px; border-bottom: 1px solid #223042; }
        td { padding: 8px 6px 8px 0; font-size: 13px; border-bottom: 1px solid #17222E; vertical-align: middle; }
        select {
          background: #0B131C;
          border: 1px solid #223042;
          border-radius: 4px;
          font-family: 'JetBrains Mono', monospace;
          font-size: 11px;
          padding: 3px 5px;
        }

        .summary { font-size: 13.5px; line-height: 1.6; color: #CBD5E1; margin: 0; }

        .saved h3 { display: flex; align-items: center; gap: 6px; font-size: 13px; color: #64748B; text-transform: uppercase; letter-spacing: 0.04em; margin: 8px 0 10px; }
        .saved-list { display: flex; flex-direction: column; gap: 6px; }
        .saved-item { display: flex; align-items: center; gap: 6px; }
        .saved-link {
          flex: 1;
          display: flex;
          align-items: center;
          gap: 8px;
          background: #121D28;
          border: 1px solid #223042;
          color: #E2E8F0;
          font-size: 13px;
          padding: 9px 10px;
          border-radius: 6px;
          cursor: pointer;
          justify-content: flex-start;
        }
        .saved-link:hover { border-color: #5EEAD4; }
        .saved-link span:nth-child(2) { flex: 1; text-align: left; }
        .delete-btn {
          background: #121D28;
          border: 1px solid #223042;
          color: #64748B;
          padding: 9px;
          border-radius: 6px;
          cursor: pointer;
        }
        .delete-btn:hover { color: #FB7185; border-color: #FB7185; }

        @media (max-width: 480px) {
          .hero h1 { font-size: 26px; }
          .plan-header { flex-direction: column; }
        }
      `}</style>
    </div>
  );
}
