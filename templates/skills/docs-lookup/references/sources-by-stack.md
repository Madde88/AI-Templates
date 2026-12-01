<!-- kit version 2026-12-01 -->

# Sources by stack

Versions change: **re-read the manifests** (`<version manifests>`) before you rely on this table. Fill the first table from your repo and keep it current at each retro.

Context7 entry point for every row: `resolve-library-id` with the library name, then `query-docs` with the version-specific ID when one exists. Library IDs are not listed because they were not verified; resolve them.

## Pinned today

| Tool     | Version     | Where pinned           | Entry point                 |
| -------- | ----------- | ---------------------- | --------------------------- |
| `<tool>` | `<version>` | `<manifest and field>` | Context7 "`<library name>`" |

## Example rows by stack

| Stack                                | Where the version lives                                                      | Entry point                                                                                          |
| ------------------------------------ | ---------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| .NET, ASP.NET Core, EF Core          | `global.json`, `Directory.Packages.props`, `<TargetFramework>` in `*.csproj` | Microsoft Learn MCP; pass the version in the query or use the `view=` URL parameter of the docs page |
| .NET MAUI                            | `<TargetFramework>` and the `Microsoft.Maui.Controls` package version        | Microsoft Learn MCP (search "maui", fetch the page for the pinned .NET version)                      |
| Next.js, React                       | `package.json` dependencies and the lockfile                                 | Context7 "next.js", "react"; check whether the installed package ships docs                          |
| Vitest, Playwright, ESLint, Prettier | `package.json` and the lockfile (or a workspace catalog)                     | Context7 with the library name; rule pages at the exact tag on GitHub                                |
| Node, pnpm                           | `package.json` `engines` and `packageManager`, `.nvmrc`                      | Context7 "node", "pnpm"; `nodejs.org/docs/latest-v<major>.x`                                         |

## Claude Code

- Index: `https://code.claude.com/docs/llms.txt`.
- Pages used most: `sub-agents`, `skills`, `hooks`, `settings`, `permissions`, `memory`, `best-practices`, `tools-reference`, `mcp`, `errors`, `agents`, `worktrees`, `cross-session-messaging`, `scheduled-tasks`.
- Fetch as `https://code.claude.com/docs/en/<page>.md`.
