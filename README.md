# Decision Trail
Rovo agent + MCP tools that surface what your team already decided, with quoted evidence from Jira & Confluence,
people/goals context from Teamwork Graph, and a Jira panel of recorded decisions.

## Setup
npm i -g @forge/cli && forge login
forge register   # writes app.id into manifest.yml (or forge create and copy src/manifest over)
npm install
forge deploy -e development
forge install -e development --site <site>.atlassian.net --product jira   # org admin; approve graph scopes

## Open items to verify on a real site
- requestConfluence from a Jira-installed app (may need multi-app compatibility)
- TWG curated field names against /gateway/api/graphql/twg/schema
- Rovo needs a Standard/Premium trial site
- Marketplace listing blocks installation-link sharing: keep a second unlicensed copy for judges
