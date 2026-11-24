## Inspiration
Every software team re-argues questions it already settled. The decision is in Jira, buried in comment 37 of a ticket nobody remembers, and the person who made it moved teams. We wanted the answer to "what did we decide, and why?" to take ten seconds instead of a meeting.

## What it does
Decision Trail finds decisions your team already made in Jira and shows them as evidence, not summaries: the exact sentence, its author, date and link, the alternatives that were rejected, the approvals around it, and who to ask next.

It works in three places:
- **Rovo agent**: ask "What did we decide about the EU payment provider?", "Who decided this and who should I ask?" or "Record this decision".
- **MCP tools**: `find-decisions` and `decision-context` are exposed through a Forge MCP server, so any Rovo Studio agent (or external MCP client) can call them.
- **Jira work item panel**: recorded decisions with rationale and evidence, plus decisions found in comments that are "Not recorded yet", each with a one-click **Record this decision** button.

## How we built it
- Forge app with `rovo:agent` (3 actions), `rovo:mcp` and `jira:issuePanel` (UI Kit).
- An evidence extractor scans the work item, linked items and comments for explicit decision language ("we decided", "going with", "approved", "rejected") and ignores proposals and open questions.
- Decisions are grouped per work item, with approvals and rejected alternatives attached as supporting evidence and older conflicting outcomes flagged.
- Teamwork Graph supplies people, teams and goals (`atlassianUserInTeams`, `jiraWorkItemComments`, `jiraWorkItemGoals`), with Jira REST as a fallback so an answer never loses its participants.
- Recorded decisions live in Forge storage per work item.

## Challenges we ran into
- Keeping the agent honest: it must never state a decision without a quote and a link, and never invent people or dates.
- Teamwork Graph only answers for people inside the caller's organization, so the app degrades gracefully and shows people without teams rather than guessing.
- Telling a real decision apart from "maybe we should...".

## Accomplishments that we're proud of
- One app, three surfaces (chat, MCP, Jira panel) sharing the same evidence engine.
- Answers that cite the exact sentence, so a reader can verify them in one click.

## What we learned
Rovo agent prompt design, Forge MCP, Teamwork Graph queries and how much trust a single quoted line earns compared with a generated summary.

## What's next for Decision Trail
Confluence pages and meeting notes as evidence sources, decision change alerts, and a Marketplace release.
