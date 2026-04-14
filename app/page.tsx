"use client";

import { useState, useEffect } from "react";
import type { Lead } from "./api/leads/route";

type ResultData = {
  status: string;
  campaign_name?: string;
  campaign_id?: string;
  leads_added?: number;
  instantly_url?: string;
  error?: string;
};

const DEFAULT_SEQUENCE = [
  {
    step: 1,
    delay: 0,
    subject: "Quick note, {{firstName}}",
    body: "Hey {{firstName}},\n\n{{icebreaker}}\n\n[Add your main pitch here — what Uppgoal does and why it matters to them.]\n\nWould love to chat if this resonates.\n\nBest,\nBjorn\nUppgoal",
  },
  {
    step: 2,
    delay: 3,
    subject: "Following up, {{firstName}}",
    body: "Hi {{firstName}},\n\nJust wanted to follow up on my earlier note.\n\n[Add follow-up message here — a different angle or a concrete result/case study.]\n\nHappy to share more details if useful.\n\nBest,\nBjorn",
  },
];

export default function Home() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [leadsLoading, setLeadsLoading] = useState(true);
  const [leadsError, setLeadsError] = useState("");
  const [selectedLeads, setSelectedLeads] = useState<Set<string>>(new Set());
  const [sequence, setSequence] = useState(DEFAULT_SEQUENCE);
  const [expandedStep, setExpandedStep] = useState<number | null>(1);
  const [launching, setLaunching] = useState(false);
  const [result, setResult] = useState<ResultData | null>(null);

  // Fetch leads from ClickUp on load
  useEffect(() => {
    fetch("/api/leads")
      .then((r) => r.json())
      .then((data) => {
        if (data.error) {
          setLeadsError(data.error);
        } else {
          setLeads(data.leads ?? []);
          // Select all by default
          setSelectedLeads(new Set((data.leads ?? []).map((l: Lead) => l.id)));
        }
      })
      .catch((e) => setLeadsError(e.message))
      .finally(() => setLeadsLoading(false));
  }, []);

  function toggleLead(id: string) {
    setSelectedLeads((prev) => {
      const next = new Set(prev);
      next.has(id) ? next.delete(id) : next.add(id);
      return next;
    });
  }

  function toggleAll() {
    if (selectedLeads.size === leads.length) {
      setSelectedLeads(new Set());
    } else {
      setSelectedLeads(new Set(leads.map((l) => l.id)));
    }
  }

  async function handleLaunch() {
    // Only send leads that are selected AND have an email address
    const toSend = leads.filter((l) => selectedLeads.has(l.id) && l.email);
    if (toSend.length === 0) return;

    setLaunching(true);
    setResult(null);

    try {
      const res = await fetch("/api/submit", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          leads: toSend,
          sequence,
        }),
      });
      const data = await res.json();
      setResult(res.ok ? data : { status: "error", error: data.error || "Something went wrong." });
    } catch {
      setResult({ status: "error", error: "Could not reach the server." });
    } finally {
      setLaunching(false);
    }
  }

  const selectedCount = selectedLeads.size;
  const readyCount = leads.filter((l) => selectedLeads.has(l.id) && l.email).length;

  return (
    <div style={{ minHeight: "100vh", background: "var(--bg)", color: "var(--text)" }}>

      {/* ── Top bar ── */}
      <div style={{
        borderBottom: "1px solid var(--border)",
        padding: "0 2rem",
        height: 56,
        display: "flex",
        alignItems: "center",
        justifyContent: "space-between",
        background: "var(--surface)",
      }}>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.65rem", letterSpacing: "0.2em", textTransform: "uppercase", color: "var(--accent)" }}>
          Uppgoal · Outreach Engine
        </span>
        <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.62rem", color: "var(--text-dim)", letterSpacing: "0.1em" }}>
          Cold Email Launcher
        </span>
      </div>

      <div style={{ maxWidth: 1100, margin: "0 auto", padding: "2.5rem 2rem" }}>

        {/* ── Page title ── */}
        <div style={{ marginBottom: "2.5rem" }}>
          <h1 style={{
            fontFamily: "var(--font-sans)",
            fontSize: "clamp(1.75rem, 4vw, 2.5rem)",
            fontWeight: 500,
            lineHeight: 1.2,
            marginBottom: "0.4rem",
          }}>
            Launch a cold email campaign
          </h1>
          <p style={{ fontFamily: "var(--font-mono)", fontSize: "0.72rem", color: "var(--text-muted)", letterSpacing: "0.04em" }}>
            Select leads from ClickUp · review the email sequence · launch to Instantly
          </p>
        </div>

        <div style={{ display: "grid", gridTemplateColumns: "1fr 380px", gap: "1.75rem", alignItems: "start" }}>

          {/* ── Left column ── */}
          <div style={{ display: "flex", flexDirection: "column", gap: "1.75rem" }}>

            {/* LEADS section */}
            <section>
              <SectionHeader
                label="Leads"
                badge={leadsLoading ? undefined : `${leads.length} in list`}
                action={leads.length > 0 ? (
                  <button onClick={toggleAll} style={linkBtnStyle}>
                    {selectedLeads.size === leads.length ? "Deselect all" : "Select all"}
                  </button>
                ) : undefined}
              />

              <div style={{
                background: "var(--surface)",
                border: "1px solid var(--border)",
                borderRadius: 4,
                overflow: "hidden",
              }}>
                {leadsLoading ? (
                  <LoadingRow text="Loading leads from ClickUp…" />
                ) : leadsError ? (
                  <ErrorRow text={leadsError} />
                ) : leads.length === 0 ? (
                  <EmptyRow text="No leads with emails found in this ClickUp list." />
                ) : (
                  <>
                    {/* Table header */}
                    <div style={{ ...tableRowStyle, background: "var(--surface-raised)", borderBottom: "1px solid var(--border)" }}>
                      <div style={{ width: 28 }} />
                      <ColHead>Name</ColHead>
                      <ColHead>Email</ColHead>
                      <ColHead>Company</ColHead>
                      <ColHead>Title</ColHead>
                    </div>
                    {/* Rows */}
                    {leads.map((lead, i) => {
                      const checked = selectedLeads.has(lead.id);
                      return (
                        <div
                          key={lead.id}
                          onClick={() => toggleLead(lead.id)}
                          style={{
                            ...tableRowStyle,
                            borderBottom: i < leads.length - 1 ? "1px solid var(--border)" : "none",
                            cursor: "pointer",
                            background: checked ? "var(--surface-raised)" : "transparent",
                            transition: "background 0.15s",
                          }}
                        >
                          <div style={{ width: 28, display: "flex", alignItems: "center" }}>
                            <Checkbox checked={checked} />
                          </div>
                          <Cell bold>{lead.first_name} {lead.last_name}</Cell>
                          <Cell mono>
                            {lead.email || (
                              <span style={{ color: "var(--text-dim)", fontStyle: "italic", fontSize: "0.68rem" }}>
                                no email yet
                              </span>
                            )}
                          </Cell>
                          <Cell>{lead.company}</Cell>
                          <Cell muted>{lead.title}</Cell>
                        </div>
                      );
                    })}
                  </>
                )}
              </div>
            </section>

            {/* EMAIL SEQUENCE section */}
            <section>
              <SectionHeader label="Email Sequence" badge={`${sequence.length} emails`} />

              <div style={{ display: "flex", flexDirection: "column", gap: "0.75rem" }}>
                {sequence.map((step, idx) => (
                  <div
                    key={step.step}
                    style={{
                      background: "var(--surface)",
                      border: "1px solid var(--border)",
                      borderRadius: 4,
                      overflow: "hidden",
                    }}
                  >
                    {/* Step header */}
                    <button
                      onClick={() => setExpandedStep(expandedStep === step.step ? null : step.step)}
                      style={{
                        width: "100%",
                        display: "flex",
                        alignItems: "center",
                        gap: "0.75rem",
                        padding: "0.875rem 1.25rem",
                        background: "none",
                        border: "none",
                        cursor: "pointer",
                        color: "var(--text)",
                        textAlign: "left",
                      }}
                    >
                      <span style={{
                        fontFamily: "var(--font-mono)",
                        fontSize: "0.62rem",
                        fontWeight: 500,
                        letterSpacing: "0.15em",
                        textTransform: "uppercase",
                        background: "var(--surface-raised)",
                        padding: "0.2rem 0.5rem",
                        borderRadius: 2,
                        color: "var(--accent)",
                        flexShrink: 0,
                      }}>
                        Email {step.step}
                      </span>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.72rem", color: "var(--text-muted)", flex: 1 }}>
                        {step.delay === 0 ? "Sends immediately" : `Day +${step.delay} follow-up`}
                      </span>
                      <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.7rem", color: "var(--text-dim)" }}>
                        {expandedStep === step.step ? "▲" : "▼"}
                      </span>
                    </button>

                    {expandedStep === step.step && (
                      <div style={{ padding: "0 1.25rem 1.25rem", borderTop: "1px solid var(--border)" }}>
                        <label style={fieldLabelStyle}>Subject line</label>
                        <input
                          value={step.subject}
                          onChange={(e) => {
                            const next = [...sequence];
                            next[idx] = { ...next[idx], subject: e.target.value };
                            setSequence(next);
                          }}
                          style={inputStyle}
                        />

                        <label style={{ ...fieldLabelStyle, marginTop: "0.875rem" }}>Body</label>
                        <textarea
                          value={step.body}
                          onChange={(e) => {
                            const next = [...sequence];
                            next[idx] = { ...next[idx], body: e.target.value };
                            setSequence(next);
                          }}
                          rows={8}
                          style={{ ...inputStyle, resize: "vertical", lineHeight: 1.65 }}
                        />
                        <p style={{ fontFamily: "var(--font-mono)", fontSize: "0.6rem", color: "var(--text-dim)", marginTop: "0.5rem" }}>
                          Variables: {"{{firstName}}"} · {"{{lastName}}"} · {"{{company}}"} · {"{{icebreaker}}"}
                        </p>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>

          </div>

          {/* ── Right column — Launch panel ── */}
          <div style={{ position: "sticky", top: "1.5rem" }}>
            <div style={{
              background: "var(--surface)",
              border: "1px solid var(--border)",
              borderRadius: 4,
              overflow: "hidden",
            }}>
              <div style={{ padding: "1.5rem", borderBottom: "1px solid var(--border)" }}>
                <h2 style={{ fontFamily: "var(--font-sans)", fontSize: "1.1rem", fontWeight: 500, marginBottom: "0.25rem" }}>
                  Ready to launch?
                </h2>
                <p style={{ fontFamily: "var(--font-mono)", fontSize: "0.68rem", color: "var(--text-muted)" }}>
                  GPT-4o-mini will personalise each email before sending.
                </p>
              </div>

              <div style={{ padding: "1.25rem 1.5rem" }}>
                {/* Summary stats */}
                {[
                  ["Selected", selectedCount.toString()],
                  ["Ready (has email)", readyCount.toString()],
                  ["Email steps", sequence.length.toString()],
                  ["Sender", "Instantly.ai"],
                ].map(([k, v]) => (
                  <div key={k} style={{ display: "flex", justifyContent: "space-between", padding: "0.45rem 0", borderBottom: "1px solid var(--border)" }}>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.65rem", color: "var(--text-muted)", letterSpacing: "0.05em" }}>{k}</span>
                    <span style={{ fontFamily: "var(--font-mono)", fontSize: "0.72rem", fontWeight: 400 }}>{v}</span>
                  </div>
                ))}
              </div>

              <div style={{ padding: "0 1.5rem 1.5rem" }}>
                <button
                  onClick={handleLaunch}
                  disabled={launching || readyCount === 0}
                  style={{
                    width: "100%",
                    padding: "0.9rem",
                    background: readyCount > 0 && !launching ? "var(--accent)" : "var(--surface-raised)",
                    color: readyCount > 0 && !launching ? "#0D1929" : "var(--text-muted)",
                    border: "none",
                    borderRadius: 3,
                    fontFamily: "var(--font-mono)",
                    fontSize: "0.68rem",
                    fontWeight: 500,
                    letterSpacing: "0.18em",
                    textTransform: "uppercase",
                    cursor: readyCount === 0 || launching ? "not-allowed" : "pointer",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "center",
                    gap: "0.5rem",
                    transition: "all 0.2s",
                  }}
                >
                  {launching ? (
                    <>
                      <span style={{
                        width: 11, height: 11,
                        border: "1.5px solid rgba(255,255,255,0.2)",
                        borderTopColor: "var(--text-muted)",
                        borderRadius: "50%",
                        animation: "spin 0.7s linear infinite",
                        display: "block",
                        flexShrink: 0,
                      }} />
                      Launching…
                    </>
                  ) : (
                    `Launch campaign (${readyCount} ready)`
                  )}
                </button>
              </div>
            </div>

            {/* Result card */}
            {result && (
              <div style={{
                marginTop: "1rem",
                padding: "1.25rem",
                background: result.status === "success" ? "var(--success-bg)" : "var(--error-bg)",
                border: `1px solid ${result.status === "success" ? "var(--success-border)" : "var(--error-border)"}`,
                borderRadius: 4,
                animation: "fade-up 0.3s ease-out",
              }}>
                <div style={{ display: "flex", alignItems: "center", gap: "0.5rem", marginBottom: "0.75rem" }}>
                  <span style={{
                    width: 7, height: 7, borderRadius: "50%",
                    background: result.status === "success" ? "var(--success)" : "var(--error)",
                    flexShrink: 0,
                  }} />
                  <span style={{
                    fontFamily: "var(--font-mono)", fontSize: "0.62rem", fontWeight: 500,
                    letterSpacing: "0.18em", textTransform: "uppercase",
                    color: result.status === "success" ? "var(--success)" : "var(--error)",
                  }}>
                    {result.status === "success" ? "Campaign launched" : "Error"}
                  </span>
                </div>

                {result.status === "error" && (
                  <p style={{ fontFamily: "var(--font-mono)", fontSize: "0.72rem", color: "var(--text-muted)" }}>{result.error}</p>
                )}

                {result.status === "success" && (
                  <div style={{ fontFamily: "var(--font-mono)", fontSize: "0.72rem" }}>
                    <p style={{ marginBottom: "0.25rem" }}><span style={{ color: "var(--text-muted)" }}>Campaign: </span>{result.campaign_name}</p>
                    <p style={{ marginBottom: "0.25rem" }}><span style={{ color: "var(--text-muted)" }}>Leads sent: </span>{result.leads_added}</p>
                    {result.instantly_url && (
                      <a href={result.instantly_url} target="_blank" rel="noopener noreferrer"
                        style={{ color: "var(--accent)", textDecoration: "none", display: "inline-flex", alignItems: "center", gap: "0.25rem", marginTop: "0.5rem" }}>
                        Open in Instantly ↗
                      </a>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

        </div>
      </div>
    </div>
  );
}

/* ── Small helper components ── */

function SectionHeader({ label, badge, action }: { label: string; badge?: string; action?: React.ReactNode }) {
  return (
    <div style={{ display: "flex", alignItems: "center", gap: "0.625rem", marginBottom: "0.75rem" }}>
      <h2 style={{ fontFamily: "var(--font-sans)", fontSize: "1rem", fontWeight: 500 }}>{label}</h2>
      {badge && (
        <span style={{
          fontFamily: "var(--font-mono)", fontSize: "0.6rem", fontWeight: 500,
          letterSpacing: "0.1em", textTransform: "uppercase",
          background: "var(--surface-raised)", color: "var(--text-muted)",
          padding: "0.15rem 0.5rem", borderRadius: 2,
        }}>{badge}</span>
      )}
      {action && <span style={{ marginLeft: "auto" }}>{action}</span>}
    </div>
  );
}

function Checkbox({ checked }: { checked: boolean }) {
  return (
    <div style={{
      width: 15, height: 15,
      border: `1px solid ${checked ? "var(--accent)" : "var(--border-accent)"}`,
      borderRadius: 2,
      background: checked ? "var(--accent)" : "transparent",
      display: "flex", alignItems: "center", justifyContent: "center",
      flexShrink: 0,
      transition: "all 0.15s",
    }}>
      {checked && <span style={{ fontSize: "0.55rem", color: "#0D1929", fontWeight: 700 }}>✓</span>}
    </div>
  );
}

function ColHead({ children }: { children: React.ReactNode }) {
  return (
    <div style={{ flex: 1, fontFamily: "var(--font-mono)", fontSize: "0.6rem", fontWeight: 500, letterSpacing: "0.15em", textTransform: "uppercase", color: "var(--text-muted)" }}>
      {children}
    </div>
  );
}

function Cell({ children, mono, bold, muted }: { children: React.ReactNode; mono?: boolean; bold?: boolean; muted?: boolean }) {
  return (
    <div style={{
      flex: 1,
      fontFamily: mono ? "var(--font-mono)" : "var(--font-sans)",
      fontSize: mono ? "0.72rem" : "0.82rem",
      fontWeight: bold ? 500 : 400,
      color: muted ? "var(--text-muted)" : "var(--text)",
      overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap",
    }}>{children}</div>
  );
}

function LoadingRow({ text }: { text: string }) {
  return (
    <div style={{ padding: "2rem", textAlign: "center", fontFamily: "var(--font-mono)", fontSize: "0.72rem", color: "var(--text-muted)" }}>
      <span style={{ display: "inline-block", width: 12, height: 12, border: "1.5px solid var(--border)", borderTopColor: "var(--accent)", borderRadius: "50%", animation: "spin 0.8s linear infinite", marginRight: "0.5rem", verticalAlign: "middle" }} />
      {text}
    </div>
  );
}

function ErrorRow({ text }: { text: string }) {
  return (
    <div style={{ padding: "1.5rem", fontFamily: "var(--font-mono)", fontSize: "0.72rem", color: "var(--error)" }}>
      {text}
    </div>
  );
}

function EmptyRow({ text }: { text: string }) {
  return (
    <div style={{ padding: "2rem", textAlign: "center", fontFamily: "var(--font-mono)", fontSize: "0.72rem", color: "var(--text-dim)" }}>
      {text}
    </div>
  );
}

const tableRowStyle: React.CSSProperties = {
  display: "flex",
  alignItems: "center",
  gap: "1rem",
  padding: "0.7rem 1rem",
};

const linkBtnStyle: React.CSSProperties = {
  fontFamily: "var(--font-mono)",
  fontSize: "0.62rem",
  color: "var(--accent)",
  background: "none",
  border: "none",
  cursor: "pointer",
  letterSpacing: "0.05em",
  padding: 0,
};

const fieldLabelStyle: React.CSSProperties = {
  display: "block",
  fontFamily: "var(--font-mono)",
  fontSize: "0.6rem",
  fontWeight: 500,
  letterSpacing: "0.18em",
  textTransform: "uppercase",
  color: "var(--text-muted)",
  marginTop: "1rem",
  marginBottom: "0.5rem",
};

const inputStyle: React.CSSProperties = {
  width: "100%",
  background: "var(--surface-raised)",
  border: "1px solid var(--border)",
  borderRadius: 2,
  padding: "0.625rem 0.75rem",
  fontFamily: "var(--font-mono)",
  fontSize: "0.75rem",
  color: "var(--text)",
  outline: "none",
};
