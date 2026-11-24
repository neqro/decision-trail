// Teamwork Graph client (curated GraphQL queries, run as the user).
// Gotchas (LeanZero, Oct 2026): op name must be company_operation; HTTP 200 can carry errors;
// pages cap at 25; rate-limited calls may return empty rows; missing scopes return empty, not errors.
import api from "@forge/api";

const OP_PREFIX = "neqro_";
const TRANSIENT = /RATE_LIMIT|THROTTL|429|502|503|504/i;
// Teamwork Graph refuses data outside the caller's organization (e.g. a person from another org): not a failure of the answer.
export const OUT_OF_ORG = /not permitted to query this organization/i;
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

export const userAri = (accountId) => `ari:cloud:identity::user/${accountId}`;
export const workItemAri = (cloudId, issueId) => `ari:cloud:jira:${cloudId}:issue/${issueId}`;

export async function twg(opName, query, variables) {
  const operationName = `${OP_PREFIX}${opName}`;
  const text = query.replace("query OP", `query ${operationName}`);
  for (let attempt = 0; ; attempt++) {
    let status = 0, json = null;
    try {
      const res = await api.asUser().requestTeamworkGraph(text, variables, operationName);
      status = res.status;
      json = await res.json().catch(() => null);
    } catch (e) {
      json = { errors: [{ message: String(e?.message || e) }] };
    }
    const err = json?.errors?.[0]?.message || (status >= 400 ? `http-${status}` : null);
    if (!err && json?.data) return { ok: true, data: json.data };
    if (attempt < 3 && TRANSIENT.test(`${err} ${status}`)) {
      await sleep(Math.min(1200, 200 * 2 ** attempt) + Math.random() * 250);
      continue;
    }
    return { ok: false, error: err || "no-data" };
  }
}

export async function twgAll(opName, query, variables, field, maxPages = 3) {
  const nodes = [];
  let after = null;
  for (let p = 0; p < maxPages; p++) {
    const r = await twg(opName, query, { ...variables, first: 25, after });
    if (!r.ok) return { ok: nodes.length > 0, nodes, complete: false, error: r.error };
    const conn = r.data?.[field];
    if (!conn?.edges) return { ok: false, nodes, complete: false, error: "no-connection" };
    for (const e of conn.edges) if (e?.node) nodes.push(e.node);
    if (!conn.pageInfo?.hasNextPage || !conn.pageInfo?.endCursor) return { ok: true, nodes, complete: true };
    after = conn.pageInfo.endCursor;
  }
  return { ok: true, nodes, complete: false, error: "max-pages" };
}

export const Q = {
  userTeams: `query OP($userId: ID!, $first: Int, $after: String) {
    atlassianUserInTeams(userId: $userId, first: $first, after: $after) {
      edges { node { ... on AtlassianTeam { id displayName } } }
      pageInfo { hasNextPage endCursor } } }`,
  workItemComments: `query OP($id: ID!, $since: String!, $first: Int, $after: String) {
    jiraWorkItemComments(id: $id, since: $since, first: $first, after: $after) {
      edges { node { ... on JiraWorkItemComment { createdAt author { name ... on AtlassianUser { accountId } } } } }
      pageInfo { hasNextPage endCursor } } }`,
  workItemGoals: `query OP($id: ID!, $first: Int, $after: String) {
    jiraWorkItemGoals(id: $id, first: $first, after: $after) {
      edges { node { ... on AtlassianGoal { name url } } }
      pageInfo { hasNextPage endCursor } } }`,
};
