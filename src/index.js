import api, { route, storage } from "@forge/api";
import { twgAll, Q, userAri, workItemAri } from "./twg.js";
import { adfToText, htmlToText, extractEvidence } from "./evidence.js";

const keyOf = (p) => String(p?.issueKey || p?.context?.jira?.issueKey || "").trim().toUpperCase();
const MAX_RESULTS = 12;

async function searchJira(topic, issueKey, notes) {
  const jql = issueKey ? `key = "${issueKey}" OR issue in linkedIssues("${issueKey}")` : `text ~ "${topic.replace(/"/g, "")}" ORDER BY updated DESC`;
  const res = await api.asUser().requestJira(route`/rest/api/3/search/jql?jql=${jql}&maxResults=10&fields=summary,description,comment,updated`);
  if (!res.ok) { notes.push(`jira search failed (${res.status})`); return []; }
  const { issues = [] } = await res.json();
  const out = [];
  for (const i of issues) {
    const base = { sourceType: "jira", key: i.key, title: i.fields.summary, url: `/browse/${i.key}` };
    out.push(...extractEvidence(adfToText(i.fields.description), topic, { ...base, author: null, date: i.fields.updated }));
    for (const c of i.fields.comment?.comments || []) {
      out.push(...extractEvidence(adfToText(c.body), topic, { ...base, author: c.author?.displayName, date: c.created }));
    }
  }
  return out;
}

async function searchConfluence(topic, notes) {
  const cql = `type = page AND text ~ "${topic.replace(/"/g, "")}" ORDER BY lastmodified DESC`;
  const res = await api.asUser().requestConfluence(route`/wiki/rest/api/search?cql=${cql}&limit=8&expand=content.body.view,content.version`);
  if (!res.ok) { notes.push(`confluence search failed (${res.status})`); return []; }
  const { results = [] } = await res.json();
  const out = [];
  for (const r of results) {
    const c = r.content || {};
    const text = htmlToText(c.body?.view?.value || r.excerpt || "");
    out.push(...extractEvidence(text, topic, {
      sourceType: "confluence", title: c.title || r.title, url: r.url || c._links?.webui,
      author: c.version?.by?.displayName || null, date: c.version?.when || r.lastModified,
    }));
  }
  return out;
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
  return { topic, recordedDecisions: recorded, evidence, notes };
}

export async function decisionContext(payload) {
  const notes = [];
  const key = keyOf(payload);
  if (!key) return { error: "Which work item? Give me a key such as DT-12." };
  const res = await api.asUser().requestJira(route`/rest/api/3/issue/${key}?fields=summary,assignee,reporter,status`);
  if (!res.ok) return { error: `Could not read ${key} (${res.status}).` };
  const issue = await res.json();
  const ari = workItemAri(payload?.context?.cloudId, issue.id);
  const [comments, goals] = await Promise.all([
    twgAll("workItemComments", Q.workItemComments, { id: ari, since: "P180D" }, "jiraWorkItemComments"),
    twgAll("workItemGoals", Q.workItemGoals, { id: ari }, "jiraWorkItemGoals"),
  ]);
  if (!comments.ok) notes.push(`comments could not be read: ${comments.error}`);
  if (!goals.ok) notes.push(`goals could not be read: ${goals.error}`);
  const people = new Map();
  for (const c of comments.nodes) {
    const n = c.author?.name || "unknown";
    const row = people.get(n) || { name: n, accountId: c.author?.accountId, comments: 0 };
    row.comments++; people.set(n, row);
  }
  const assignee = issue.fields.assignee;
  let assigneeTeams = [];
  if (assignee) {
    const t = await twgAll("userTeams", Q.userTeams, { userId: userAri(assignee.accountId) }, "atlassianUserInTeams");
    if (!t.ok) notes.push(`teams could not be read: ${t.error}`);
    assigneeTeams = t.nodes.map((x) => x.displayName);
  }
  return {
    workItem: { key, summary: issue.fields.summary, status: issue.fields.status?.name },
    assignee: assignee ? { name: assignee.displayName, teams: assigneeTeams } : null,
    reporter: issue.fields.reporter?.displayName || null,
    participants: [...people.values()].sort((a, b) => b.comments - a.comments),
    goals: goals.nodes.map((g) => ({ name: g.name, url: g.url })),
    recordedDecisions: (await storage.get(`decisions:${key}`)) || [],
    notes,
  };
}

export async function recordDecision(payload) {
  const key = keyOf(payload);
  const statement = String(payload?.statement || "").trim();
  if (!key || !statement) return { error: "I need a work item key and the decision statement." };
  const entry = {
    statement,
    rationale: payload?.rationale || null,
    evidenceUrls: String(payload?.evidenceUrls || "").split(",").map((s) => s.trim()).filter(Boolean),
    recordedBy: payload?.context?.accountId || null,
    recordedAt: new Date().toISOString(),
  };
  const list = (await storage.get(`decisions:${key}`)) || [];
  list.unshift(entry);
  await storage.set(`decisions:${key}`, list.slice(0, 50));
  return { saved: true, workItem: key, decision: entry, total: list.length };
}
