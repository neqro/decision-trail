# Decision Trail

**Stop re-arguing settled questions.** Decision Trail finds what your team already decided in Jira, quotes the exact
sentence with its author, date and link, shows the rejected alternatives and approvals around it, and tells you who to
ask, using Teamwork Graph for people, teams and goals.

It works in three places:

| Where | What you get |
|---|---|
| **Rovo agent** (Rovo chat) | "What did we decide about X?", "Who decided this and who should I ask?", "Record this decision." |
| **MCP tools** (Rovo Studio agents and external MCP clients) | `find-decisions` and `decision-context` as tools any agent can call |
| **Jira work item panel** | Recorded decisions, plus decisions found in the comments that are not recorded yet, each with a one-click **Record this decision** button |

## How it works

1. **Evidence, not summaries.** `src/evidence.js` scans the work item, its linked items and their comments for explicit
   decision language ("we decided", "we will use", "going with", "agreed", "approved", "rejected"). Proposals and open
   questions are not decisions.
2. **One decision, its evidence under it.** `groupDecisions` keeps one decision per work item, attaches approvals and
   rejected alternatives as supporting evidence, and flags older outcome statements on the same item as possible
   conflicts.
3. **People and context from Teamwork Graph.** `src/twg.js` reads work item comments, linked goals and each person's teams
   (`atlassianUserInTeams`, `jiraWorkItemComments`, `jiraWorkItemGoals`). If Teamwork Graph returns nothing, Jira REST
   comments are used so the answer never loses its participants.
4. **Recorded decisions** are stored in Forge KVS per work item and shown in the panel.

The agent never states a decision without a quote and a link, and never invents people, dates or links.

## Install (judges)

1. Open the installation link from the Devpost submission and pick your Jira site. Approve the scopes.
2. Seed demo data (optional, 7 realistic payment-platform decision threads):
   ```
   JIRA_BASE=https://<site>.atlassian.net JIRA_PROJECT=<PROJECT KEY> \
   JIRA_EMAIL=<your email> JIRA_TOKEN=<API token> python3 demo/seed.py
   ```
   Or write a comment like "We decided to go with Adyen. Stripe was rejected because of SCA retry limits." on any work item.

## Try it

- **Rovo chat:** open Rovo, choose **Decision Trail** from the agent menu ("Rovo ⌄"), then ask
  - "What did we decide about the EU payment provider?"
  - "Who decided this and who should I ask? PLAT-33510"
  - "Record this decision" (the agent confirms the wording first)
- **Jira panel:** open a work item, click the **Apps** icon under the title and add **Decision Trail**. Found decisions appear
  under "Not recorded yet"; click **Record this decision** and the card moves to "Recorded" with its rationale and evidence.
- **MCP:** in Rovo Studio create an agent, then Tools > Connected apps > Decision Trail, and add **Find decisions** and
  **Decision context**. External MCP clients can connect once an admin enables external MCP for the app
  (see `skills/decision-trail.skill.md`).

## Codegeist 2026

- **Category:** Apps for Software Teams
- **Bonus fit:** Rovo agent with three actions; Forge MCP server (`rovo:mcp`); Teamwork Graph data (comments, teams, goals)

## Develop

```
npm i -g @forge/cli && forge login
npm install
forge deploy -e development
forge install -e development --site <site>.atlassian.net --product jira --confirm-scopes
forge logs -e development --since 20m
```

Modules (`manifest.yml`): `rovo:agent` decision-trail-agent (prompt in `prompts/prompt.md`), actions `find-decisions`,
`decision-context`, `record-decision`, `rovo:mcp` decision-trail-mcp, `jira:issuePanel` decision-trail-panel
(`src/panel.js`, `src/frontend/panel.jsx`).

## Known limits

- Jira only for now; Confluence search is disabled until the app is installed on Confluence too.
- Teamwork Graph only returns people and teams inside the caller's organization; people outside it are shown without teams.
