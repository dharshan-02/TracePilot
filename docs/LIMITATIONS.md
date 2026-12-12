[← TracePilot](../README.md) · [All guides](../README.md#documentation) · [Troubleshooting](GUIDE.md#troubleshooting)

# Supported inputs and limits

## Capacity

The [server defaults](../server/src/config.ts) and [hosted blueprint](../render.yaml) set the following ceilings. Read `GET /api/v1/import-limits` in an active workspace for the effective GitHub settings.

| Limit | Local defaults | Hosted defaults |
| --- | ---: | ---: |
| Eligible source files per revision | 200 | 100 |
| Total bytes per revision | 5 MiB | 1 MiB |
| Bytes per source file | 128 KiB | 128 KiB |
| Directed edges per revision | 10,000 | 10,000 |
| Import attempts per minute per client | 8 | 3 |
| Repositories per workspace | No application cap | 3 |
| Reports per workspace | No application cap | 20 |
| Saved analysis payload | 2 MiB | 2 MiB |

The GitHub API can apply its own quota. A small PR can exceed the file limit because the importer reads both revision trees. The built-in sample works without calling GitHub.

## Files and resolution

Only JS, JSX, TS, TSX, MJS and CJS source enters the index. Generated/minified patterns, declarations, vendor/build directories, symlinks, submodules, secret-like paths and unsupported formats are excluded. Filename patterns cannot identify every generated or sensitive file.

Path length is bounded at 512 characters. GitHub imports use a 2 MiB tree/metadata response ceiling, reject truncated trees and require regular UTF-8 blobs. Blob responses have a separate byte cap. Each edge retains up to eight occurrences and each file retains up to eight diagnostics.

TypeScript resolution supports the nearest `tsconfig.json`, local relative inheritance from indexed tsconfig files, `baseUrl`, exact paths and single-wildcard paths. Each paths map can contain up to 128 entries with eight targets each. Package-based or array inheritance, project references, package exports, bundler substitutions, computed imports, runtime dispatch and type-checker semantics remain outside scope. A shadowed require identifier can produce a false positive. Warnings disclose missing relative imports and parser diagnostics.

See [alias resolution](ARCHITECTURE.md#typescript-resolution) for configuration discovery and precedence.

## GitHub and workspace behavior

- Each ready GitHub repository contains two immutable revisions. Importing another pair under the same slug requires deleting the existing repository and its reports. The sample includes a baseline and two independent targets. A public repository with matching refs or no supported files is rejected.
- Hosted GitHub and email logins create separate workspaces. No account linking or private repository access is included. Discovery searches by public name or owner, supports up to 50 pages and excludes unsupported branch names. Use direct URLs and commit refs when useful. Discovery and import both depend on the GitHub API quota.
- Pull requests need an accessible public head repository and two distinct commits. Imports analyze eligible files across both trees, so a small PR in a large project may exceed the limit. The saved pair does not follow subsequent pushes. Deleted forks and private repos are unsupported.

Email accounts have no mailbox verification or password reset. Guest sessions last two hours. Team workspaces and bulk history export are outside the current scope.

## Reading the results

- A changed source path always produces a new diff entry. Renames appear as deletion plus addition. Per-file diffs have a 2,400-edit and 1.5-second computation budget. A comparison that exceeds this budget returns a recoverable 422. Whitespace can affect line counts.
- Union paths can mix revisions. Ties yield one representative shortest path. Test recommendation reasons and heuristic-v1 scores are static evidence. Actual test execution, measured coverage, vulnerability scanning and deployment prediction require other tools.
- Large graphs default to a bounded selected neighborhood of at most 80 nodes. The file list, change list and impact evidence preserve access to files outside the current canvas. Dense graphs and cycles can require zooming or list view.
- PDF and Markdown summarize the saved result and show at most six files per impact chain. JSON preserves the complete predecessor data. PDF uses readable Unicode escapes outside the supported Latin-1 range. None of these downloads contains the raw source diff.

## Operating model

A single API process owns each database in either mode. The code supports standalone MongoDB without transactions. A process interruption can leave a failed import or pending deletion. Startup/retry completes the documented recovery sequence. Live progress is indeterminate during fetch/index. See the [write lifecycle](ARCHITECTURE.md#write-lifecycle) for recovery details.
