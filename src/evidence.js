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
