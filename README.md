# AI-Templates

A multi-agent [Claude Code](https://code.claude.com/docs) workflow that takes an issue from plan to pull request at a stated quality bar, with one human owner who decides and merges, plus a template kit you can copy into a new repository. It works for any stack, for example a .NET API, a .NET MAUI app or a Next.js app, in the cloud or locally.

- **[playbook/](playbook/README.md)**: the concepts and rules, each with its reason ([README](playbook/README.md)), day-to-day operation ([running](playbook/running.md)), installing it ([setup](playbook/setup.md)) and what running it taught ([lessons-learned](playbook/lessons-learned.md)).
- **[templates/](templates/README.md)**: the kit: `AGENTS.md` and `CLAUDE.md` templates, settings, a read-only guard hook with tests, skills, agents, rules and the GitHub issue and PR templates.

Start with the playbook, then follow [playbook/setup.md](playbook/setup.md).

To check the hook tests: `cd templates/hooks && node --test`.
