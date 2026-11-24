import api, { route } from "@forge/api";
import { kvs as storage } from "@forge/kvs";
import { twgAll, Q, userAri, workItemAri, OUT_OF_ORG } from "./twg.js";
import { adfToText, htmlToText, extractEvidence, groupDecisions } from "./evidence.js";

const keyOf = (p) => String(p?.issueKey || p?.context?.jira?.issueKey || "").trim().toUpperCase();
const MAX_RESULTS = 12;

// Site base URL (e.g. https://acme.atlassian.net) so evidence links open from Rovo chat, not only inside Jira.
let baseCache = null;
async function siteBase() {
  if (baseCache) return baseCache;
  try {
    const r = await api.asApp().requestJira(route`/rest/api/3/serverInfo`);
    if (r.ok) baseCache = String((await r.json()).baseUrl || "").replace(/\/$/, "");
  } catch (e) { /* fall back to relative links */ }
  return baseCache || "";
}
// Cloud id for Teamwork Graph ARIs: from the invocation context, else from the site itself
// (Rovo chat outside a work item may not carry it, and a wrong id gives "not permitted to query this organization").
let cloudIdCache = null;
async function cloudIdOf(payload) {
  const fromCtx = payload?.context?.cloudId;
  if (fromCtx) return fromCtx;
  if (cloudIdCache) return cloudIdCache;
  try {
    const r = await api.asApp().requestJira(route`/_edge/tenant_info`);
    if (r.ok) cloudIdCache = (await r.json()).cloudId || null;
  } catch (e) { /* leave empty */ }
  return cloudIdCache;
}
const absUrl = (base, u) => (u && u.startsWith("/") && base ? base + u : u);

async function searchJira(topic, issueKey, notes) {
  const jql = issueKey ? `key = "${issueKey}" OR issue in linkedIssues("${issueKey}")` : `text ~ "${topic.replace(/"/g, "")}" ORDER BY updated DESC`;
  const res = await api.asUser().requestJira(route`/rest/api/3/search/jql?jql=${jql}&maxResults=10&fields=summary,description,comment,updated`);
  if (!res.ok) { notes.push(`jira search failed (${res.status})`); return []; }
  const { issues = [] } = await res.json();
  const site = await siteBase();
  const out = [];
  for (const i of issues) {
    const base = { sourceType: "jira", key: i.key, title: i.fields.summary, url: `${site}/browse/${i.key}` };
    out.push(...extractEvidence(adfToText(i.fields.description), topic, { ...base, author: null, date: i.fields.updated }));
    for (const c of i.fields.comment?.comments || []) {
      out.push(...extractEvidence(adfToText(c.body), topic, { ...base, author: c.author?.displayName, authorId: c.author?.accountId, date: c.created }));
    }
  }
  return out;
}

// Confluence search is off until the demo site has Confluence (see src/confluence.disabled.txt).
async function searchConfluence(topic, notes) {
  notes.push("confluence search disabled");
  return [];
}

export async function findDecisions(payload) {
  const notes = [];
  const topic = String(payload?.topic || "").trim();
  if (!topic) return { error: "Give me a topic to look for decisions on." };
  const issueKey = keyOf(payload) || null;
  const [jira, conf] = await Promise.all([searchJira(topic, issueKey, notes), searchConfluence(topic, notes)]);
  const recorded = issueKey ? (await storage.get(`decisions:${issueKey}`)) || [] : [];
  const evidence = [...jira, ...conf]
    .sort((a, b) => b.score - a.score || String(b.date).localeCompare(String(a.date)))
    .slice(0, MAX_RESULTS);
  const decisions = groupDecisions([...jira, ...conf]);
  const grouped = new Set(decisions.flatMap((d) => [d.statement, ...d.supporting.map((x) => x.quote), ...d.earlierStatements.map((x) => x.quote)]));
  const otherEvidence = evidence.filter((e) => !grouped.has(e.quote));
  return { topic, recordedDecisions: recorded, decisions, otherEvidence, notes };
}

export async function decisionContext(payload) {
  const notes = [];
  const key = keyOf(payload);
  if (!key) return { error: "Which work item? Give me a key such as DT-12." };
  const res = await api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=summary,assignee,reporter,status,comment`);
  if (!res.ok) return { error: `Could not read ${key} (${res.status}).` };
  const issue = await res.json();
  const cloudId = await cloudIdOf(payload);
  const ari = workItemAri(cloudId, issue.id);
  const [comments, goals] = await Promise.all([
    twgAll("workItemComments", Q.workItemComments, { id: ari, since: "P180D" }, "jiraWorkItemComments"),
    twgAll("workItemGoals", Q.workItemGoals, { id: ari }, "jiraWorkItemGoals"),
  ]);
  // Out-of-organization refusals are expected (the REST fallback still gives participants), so log them instead of
  // warning the user that the answer is incomplete.
  const unavailable = [];
  const soft = (what, r) => { if (r.ok) return; (OUT_OF_ORG.test(r.error) ? unavailable : notes).push(`${what} could not be read: ${r.error}`); };
  soft("comments", comments); soft("goals", goals);
  // Fall back to Jira REST comments when Teamwork Graph returns nothing, so the answer never loses participants.
  const commentAuthors = comments.nodes.length
    ? comments.nodes.map((c) => ({ name: c.author?.name, accountId: c.author?.accountId }))
    : (issue.fields.comment?.comments || []).map((c) => ({ name: c.author?.displayName, accountId: c.author?.accountId }));
  const participantsSource = comments.nodes.length ? "teamwork-graph" : "jira-rest";
  const people = new Map();
  for (const a of commentAuthors) {
    const n = a.name || "unknown";
    const row = people.get(n) || { name: n, accountId: a.accountId, comments: 0 };
    row.comments++; people.set(n, row);
  }
  const assignee = issue.fields.assignee;
  const site = await siteBase();
  const profile = (id) => (id && site ? `${site}/jira/people/${id}` : null);
  // Teams per person from Teamwork Graph, looked up once per account (assignee, decision authors, top participants).
  const teamCache = new Map();
  const teamsOf = (accountId) => {
    if (!accountId) return Promise.resolve([]);
    if (!teamCache.has(accountId)) {
      // Keep the last good answer per person so a Teamwork Graph hiccup does not drop teams from the answer.
      teamCache.set(accountId, twgAll("userTeams", Q.userTeams, { userId: userAri(accountId) }, "atlassianUserInTeams").then(async (t) => {
        const ck = `teams:${accountId}`;
        if (t.ok) {
          const names = t.nodes.map((x) => x.displayName).slice(0, 5);
          await storage.set(ck, { names, at: new Date().toISOString() });
          return names;
        }
        const cached = await storage.get(ck);
        if (cached?.names) return cached.names;
        (OUT_OF_ORG.test(t.error) ? unavailable : notes).push(`teams could not be read: ${t.error}`);
        return [];
      }));
    }
    return teamCache.get(accountId);
  };
  const scan = await scanWorkItem(key, "");
  notes.push(...scan.notes.filter((n) => !n.startsWith("confluence")));
  const topParticipants = [...people.values()].sort((a, b) => b.comments - a.comments).slice(0, 5);
  const [assigneeTeams, decisions, participants] = await Promise.all([
    assignee ? teamsOf(assignee.accountId) : [],
    Promise.all(scan.decisions.slice(0, 5).map(async (d) => ({
      statement: d.statement, url: d.url, date: d.date, confidence: d.confidence,
      decidedBy: d.author ? { name: d.author, teams: await teamsOf(d.authorId), profileUrl: profile(d.authorId) } : null,
      supporting: d.supporting, earlierStatements: d.earlierStatements,
    }))),
    Promise.all(topParticipants.map(async (p) => ({ name: p.name, comments: p.comments, teams: await teamsOf(p.accountId), profileUrl: profile(p.accountId) }))),
  ]);
  const uniqNotes = [...new Set(notes)];
  console.log(JSON.stringify({ fn: "decisionContext", key, ctxCloudId: Boolean(payload?.context?.cloudId), cloudId: Boolean(cloudId), twgComments: comments.nodes.length, twgGoals: goals.nodes.length, decisions: decisions.length, teamLookups: teamCache.size, participantsSource, notes: uniqNotes, unavailable: [...new Set(unavailable)] }));
  return {
    participantsSource,
    workItem: { key, summary: issue.fields.summary, status: issue.fields.status?.name, url: site ? `${site}/browse/${key}` : null },
    decisions,
    assignee: assignee ? { name: assignee.displayName, teams: assigneeTeams, profileUrl: profile(assignee.accountId) } : null,
    reporter: issue.fields.reporter?.displayName || null,
    participants,
    goals: goals.nodes.map((g) => ({ name: g.name, url: g.url })),
    recordedDecisions: (await storage.get(`decisions:${key}`)) || [],
    notes: uniqNotes,
  };
}

// Shared with the issue panel: grouped decisions found in one work item and its links.
export async function scanWorkItem(issueKey, topic) {
  const notes = [];
  const evidence = await searchJira(topic, issueKey, notes);
  return { decisions: groupDecisions(evidence), notes };
}

export async function saveDecision(key, entry) {
  const list = (await storage.get(`decisions:${key}`)) || [];
  list.unshift(entry);
  await storage.set(`decisions:${key}`, list.slice(0, 50));
  return list.length;
}

export async function recordDecision(payload) {
  const key = keyOf(payload);
  const statement = String(payload?.statement || "").trim();
  if (!key || !statement) return { error: "I need a work item key and the decision statement." };
  const site = await siteBase();
  const entry = {
    statement,
    rationale: payload?.rationale || null,
    evidenceUrls: String(payload?.evidenceUrls || "").split(",").map((s) => absUrl(site, s.trim())).filter(Boolean),
    recordedBy: payload?.context?.accountId || null,
    recordedAt: new Date().toISOString(),
  };
  const total = await saveDecision(key, entry);
  return { saved: true, workItem: key, decision: entry, total };
}
