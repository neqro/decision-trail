# Decision Trail skill (for MCP agents)

Use Decision Trail before proposing a design, changing behavior, or reopening a question in a Jira project.

Tools
- `find-decisions(topic, issueKey?)`: past decisions on a topic. Each decision has `statement` (exact quote), `url`,
  `author`, `date`, `supporting` (approvals and rejected alternatives) and `earlierStatements` (possible conflicts).
- `decision-context(issueKey?)`: for one work item, the decisions with `decidedBy` (name, Teamwork Graph teams,
  profileUrl), the assignee, participants with comment counts and teams, and linked goals.

Rules
1. Call `find-decisions` with the topic before suggesting a change. If a decision exists, follow it, or cite it with its
   quote and link when you propose changing it.
2. Quote the `statement` word for word with its link, author and date. Never claim a decision without one.
3. If `earlierStatements` is not empty, show both statements, newest first, and say they may conflict.
4. For "who decided" or "who should I ask", call `decision-context`. The decider is the statement's author, not whoever
   recorded it. Link people only with the `profileUrl` you were given.

Connecting from outside Atlassian: an org admin enables external MCP for the app, then clients connect to
`https://mcp.atlassian.com/forge/<appId>`.
