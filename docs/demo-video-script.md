# Decision Trail — demo video script (target 3:30, hard limit < 5:00)

Rules (Codegeist): English, public YouTube, no third-party music or trademarks beyond Atlassian products shown,
show the app working on an Atlassian site. Record at 1920x1080, browser zoom 110%, hide bookmarks bar.
Site: one-atlas-sgci.atlassian.net, project PLAT (seeded by demo/seed.py).

## 0:00–0:20 Problem (title card, then Jira board)
VO: "Every team re-argues decisions it already made. The answer is buried in a comment three tickets away,
and nobody remembers who decided or why. Decision Trail finds it, quotes it, and tells you who to ask."

## 0:20–1:20 Rovo agent: what did we decide?
Shot: Rovo chat, pick Decision Trail from the agent menu.
Type: "What did we decide about the EU payment provider?"
Show: quoted Adyen decision with link, author, date; Stripe rejected (SCA retry limits); finance approval Nov 18.
VO: "Every answer is a direct quote with a link, author and date. Approvals and rejected alternatives sit under the
decision, so you see the reasoning, not just the outcome. No quote, no claim."

## 1:20–2:05 Who decided and who should I ask? (Teamwork Graph)
Type: "Who decided this and who should I ask? PLAT-33510"
Show: Decided by, who to ask, Mitch Davis with Team Pulse / Echo / Atlas.
VO: "Decision context comes from Teamwork Graph: the people on the work item, their teams and linked goals,
so you know exactly who to pull in."

## 2:05–2:50 Jira panel: found → recorded
Shot: open PLAT-33511, Decision Trail panel shows "Not recorded yet" with the Postgres decision and Redis rejected.
Click "Record this decision" → card becomes Recorded with Why and Evidence.
VO: "Inside Jira, the panel spots decisions hiding in comments. One click records it, with its rationale and evidence,
right where the work happens." (Before recording: reset PLAT-33511 recorded decisions so the Found state shows.)

## 2:50–3:20 MCP: any agent can use it
Shot: Rovo Studio > agent "MCP Test" > Tools > Connected apps > Decision Trail (Find decisions, Decision context).
Ask it about PLAT-33510, show the same Adyen answer.
VO: "The same tools ship as a Forge MCP server, so any Rovo agent, and external MCP clients, can check past
decisions before proposing a change."

## 3:20–3:35 Close
Card: "Decision Trail — Rovo agent · MCP tools · Teamwork Graph · Jira panel. Built on Forge."
VO: "Stop re-arguing settled questions. Decision Trail."

## Prep checklist
- [ ] On PLAT-33511 click "Remove" on the recorded card before the take so the Found state shows
- [ ] Fresh Rovo chats for each question
- [ ] Production deploy and install (no DEV lozenge on panel)
- [ ] Voice-over recorded separately, no background music
