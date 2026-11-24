import { makeResolver } from "@forge/resolver";
import api, { route } from "@forge/api";
import { kvs as storage } from "@forge/kvs";
import { scanWorkItem, saveDecision } from "./index.js";

// makeResolver avoids the CJS default-export interop error ("is not a constructor") in the Forge bundle.
export const handler = makeResolver({
  getDecisions: async ({ context }) => {
    const key = context?.extension?.issue?.key;
    const recorded = (await storage.get(`decisions:${key}`)) || [];
    let found = [], notes = [];
    try {
      const r = await api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=summary`);
      const summary = r.ok ? (await r.json()).fields?.summary || "" : "";
      const scan = await scanWorkItem(key, summary || key);
      notes = scan.notes;
      // Hide found decisions already recorded (same quote, or mostly the same words for older entries).
      const words = (t) => new Set(String(t).toLowerCase().match(/[a-z0-9]{4,}/g) || []);
      const same = (a, b) => { const A = words(a), B = words(b); const n = [...A].filter((w) => B.has(w)).length; return n / Math.max(1, Math.min(A.size, B.size)) >= 0.6; };
      found = scan.decisions.filter((d) => !recorded.some((r) => r.sourceQuote === d.statement || same(r.statement, d.statement) || (r.evidenceUrls || []).some((u) => u.endsWith(`/browse/${d.key}`))));
    } catch (e) {
      notes.push(`scan failed: ${e?.message || e}`);
    }
    return { key, decisions: recorded, found, notes };
  },
  recordFound: async ({ payload, context }) => {
    const key = context?.extension?.issue?.key;
    const d = payload?.decision;
    if (!key || !d?.statement) return { error: "nothing to record" };
    const rejection = (d.supporting || []).find((x) => x.role === "rejection");
    const entry = {
      statement: d.statement,
      sourceQuote: d.statement,
      rationale: rejection ? rejection.quote : null,
      evidenceUrls: [...new Set([d.url, ...(d.supporting || []).map((x) => x.url)].filter(Boolean))],
      decidedBy: d.author || null,
      decidedAt: d.date || null,
      recordedBy: context?.accountId || null,
      recordedAt: new Date().toISOString(),
    };
    await saveDecision(key, entry);
    return { saved: true };
  },
  // Undo a recorded decision (wrong pick, or superseded). Matched by recordedAt so list order changes are safe.
  removeRecorded: async ({ payload, context }) => {
    const key = context?.extension?.issue?.key;
    const list = (await storage.get(`decisions:${key}`)) || [];
    const next = list.filter((d) => d.recordedAt !== payload?.recordedAt);
    if (next.length === list.length) return { removed: false };
    if (next.length) await storage.set(`decisions:${key}`, next); else await storage.delete(`decisions:${key}`);
    return { removed: true };
  },
});
