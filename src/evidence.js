// Evidence extraction: pick sentences that look like decisions, with a confidence score.
// Ported idea from the Python "Evidence Miner" core: quote exact text, never paraphrase as evidence.
const DECISION = /\b(we (have )?decided|decision( is|:)|agreed( to| on)?|we will (go with|use)|going with|approved|rejected|chose|selected|final answer|settled on)\b/i;
const PROPOSAL = /\b(propose|suggest|should we|what if|maybe|consider|option)\b/i;

export function adfToText(node) {
  if (!node) return "";
  if (typeof node === "string") return node;
  if (node.type === "text") return node.text || "";
  return (node.content || []).map(adfToText).join(node.type === "paragraph" ? "\n" : " ");
}

export function htmlToText(html = "") {
  return html.replace(/<[^>]+>/g, " ").replace(/&nbsp;/g, " ").replace(/\s+/g, " ").trim();
}

export function extractEvidence(text, topic, source) {
  const words = topic.toLowerCase().split(/\s+/).filter((w) => w.length > 2);
  const sentences = text.split(/(?<=[.!?])\s+|\n+/).map((s) => s.trim()).filter((s) => s.length > 15 && s.length < 600);
  const out = [];
  for (const s of sentences) {
    const lower = s.toLowerCase();
    const topicHits = words.filter((w) => lower.includes(w)).length;
    const isDecision = DECISION.test(s);
    if (!isDecision && topicHits === 0) continue;
    const score = (isDecision ? 0.6 : 0) + Math.min(0.4, topicHits * 0.15) - (PROPOSAL.test(s) && !isDecision ? 0.2 : 0);
    if (score < 0.5) continue;
    out.push({ quote: s, kind: isDecision ? "decision" : "mention", score: +score.toFixed(2), ...source });
  }
  return out;
}

// Grouping: one decision per work item, with approvals, rejections and other mentions as supporting evidence.
const OUTCOME = /\b(we (have )?decided|decision( is|:)|we will (go with|use)|going with|chose|selected|settled on|final answer|agreed( to| on)?)\b/i;
const APPROVAL = /\b(approved|signed off|sign-off|green ?lit)\b/i;
const REJECTION = /\b(rejected|ruled out|dropped|not going with)\b/i;

export function roleOf(quote) {
  if (OUTCOME.test(quote)) return "outcome";
  if (APPROVAL.test(quote)) return "approval";
  if (REJECTION.test(quote)) return "rejection";
  return "mention";
}

export function groupDecisions(evidence) {
  const byItem = new Map();
  for (const e of evidence) {
    const k = e.key || e.url;
    if (!byItem.has(k)) byItem.set(k, []);
    byItem.get(k).push({ ...e, role: roleOf(e.quote) });
  }
  const decisions = [];
  for (const items of byItem.values()) {
    const outcomes = items.filter((e) => e.role === "outcome")
      .sort((a, b) => String(b.date).localeCompare(String(a.date)) || b.score - a.score);
    if (!outcomes.length) continue;
    const [main, ...older] = outcomes;
    const supporting = items.filter((e) => e !== main && e.role !== "mention" && !older.includes(e))
      .sort((a, b) => String(a.date).localeCompare(String(b.date)));
    decisions.push({
      statement: main.quote, key: main.key, title: main.title, url: main.url, author: main.author, authorId: main.authorId, date: main.date,
      supporting: supporting.map(({ quote, role, author, date, url }) => ({ quote, role, author, date, url })),
      // Older outcome statements on the same item may be superseded or conflicting; the agent must show them.
      earlierStatements: older.map(({ quote, author, date, url }) => ({ quote, author, date, url })),
      confidence: +Math.min(1, main.score + 0.1 * supporting.filter((x) => x.role === "approval").length).toFixed(2),
    });
  }
  return decisions.sort((a, b) => b.confidence - a.confidence || String(b.date).localeCompare(String(a.date)));
}
