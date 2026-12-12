[← TracePilot](../README.md) · [All guides](../README.md#documentation) · [Supported inputs and limits](LIMITATIONS.md)

# Review a change

[Try the sample](#try-the-sample) · [Compare two revisions](#compare-two-revisions) · [Analyze a pull request](#analyze-a-pull-request) · [Read a report](#read-a-report) · [Troubleshooting](#troubleshooting)

## Choose a workspace

| Where you start | What you can review | What happens to reports |
| --- | --- | --- |
| [Live demo](https://tracepilot-ks.vercel.app/) → **Try the demo** | The checkout sample | Each guest session lasts two hours. You can start another at any time. |
| **Continue with GitHub** or email sign-in | Sample, public repositories and public PRs | Account history persists after the seven-day session ends. Sign back in using the same method. |
| [Local installation](../README.md#run-locally) | Sample and public GitHub inputs without signing in | One workspace in your configured MongoDB database |

GitHub and email sign-in create separate workspaces, even with the same email address. Open **My profile** or **Demo session** in the sidebar to check expiry and adjust motion. Download guest reports before logging out. A fresh guest session cannot reopen them.

## Try the sample

[![Overview showing where to start a guided review or import code](images/overview.png)](images/overview.png)

1. On **Overview**, choose **Start guided review → Load sample project**. TracePilot indexes three revisions of a checkout service. Loading it again reuses the indexed snapshots.
2. Choose **Session expiry → Compare and save → Open saved report**.
3. Find `src/routes/account.ts` in **Impact paths**. The route imports `src/middleware/auth.ts`, which imports the changed `src/auth/session.ts`. The checkout route shares the same middleware.
4. Open **Dependency explorer** and select the baseline. Search for `auth.ts` to see the source line for `../auth/session` and both route importers. Switch to the list for keyboard navigation or a crowded graph.

**Try a second change.** Compare **Baseline** with **Price formatting** in **Change analysis**. Inspect `src/routes/catalog.ts`. The specifier `@services/catalog` resolves through TypeScript paths. A config change can redirect an import even when the importing file has no line edits. TracePilot labels that case `remapped`.

## Compare two revisions

On **Overview**, select **Import repository**. Browse public projects by owner or name, or enter an `owner/repo` or GitHub HTTPS URL. GitHub users can also choose **My public repositories**.

| Example field | Value |
| --- | --- |
| Repository | [sindresorhus/is-stream](https://github.com/sindresorhus/is-stream) |
| Baseline | `v3.0.0` |
| Target | `v4.0.0` |

Choose branches from the dropdowns or type tags or commit SHAs. The refs must point to different commits. Select **Import revisions → Compare revisions → Run analysis**. TracePilot saves the resolved commit IDs so later branch updates leave this review intact.

## Analyze a pull request

1. Select **Analyze pull request**. Pick a public repository and browse open or closed PRs. You can also paste a URL such as [is-stream #17](https://github.com/sindresorhus/is-stream/pull/17).
2. Select **Analyze pull request** to import the merge base and PR head, save the comparison and open the report. The merge base is the common ancestor of the two branches. It excludes changes unique to the base branch.
3. Check the revision IDs and source link. TracePilot only reads public data. It never posts a review or a comment.

A numbered PR and a two-ref comparison can coexist for the same repository. Both import two source trees, so even a one-line PR can exceed the [revision limits](LIMITATIONS.md#capacity).

## Read a report

| Question | Where to look |
| --- | --- |
| What changed? | Select a changed file for the line diff. Renames appear as an addition and a deletion. |
| Who uses it? | Direct dependents import the changed module. Indirect dependents reach it through other imports. The counts exclude changed files and tests. |
| How confident should I be? | Check parser diagnostics, unresolved imports and revision labels. An impact path can combine edges from both snapshots. |
| Why this priority? | Open the weighted factors. See the [worked score](ARCHITECTURE.md#review-heuristic) for Session expiry. |
| Which tests should I try? | Check each recommendation's import path or filename match. Run those tests in the source project to confirm behavior. |

Reopen a saved review from **History**. Choose Markdown for a PR discussion, PDF for a handoff or JSON for the complete stored analysis. For raw line changes, return to the report in TracePilot.

> [!WARNING]
> Deleting a report keeps the indexed revisions. Deleting a repository also removes its snapshots, source, edges and reports. Save any exports you need before replacing an import.

## Troubleshooting

| Symptom | Next step |
| --- | --- |
| The first page is slow | Allow the hosted service to wake up. Check [readiness](https://tracepilot-ks.vercel.app/health) and retry. |
| GitHub imports are unavailable | Leave the guest workspace after exporting your reports and sign in with an account. |
| Only one branch appears | Enter a tag or a commit SHA for the other ref. A filtered picker page can be empty even when another page is available. |
| GitHub refuses a request or returns 429 | Wait for the quota to reset. The sample works independently of GitHub. |
| A repository already exists | Open its saved pair. Retry failed imports with the same slug. Replacing a ready pair requires removing the repository first. |
| An expected file is missing | Check the searchable list, supported extensions, excluded paths and alias warnings. The canvas shows at most 80 nodes. |
| Sign-in says “Use the published TracePilot application” | Open the [production domain](https://tracepilot-ks.vercel.app/). Operators should check the [domain configuration](DEPLOYMENT.md#changing-the-domain). |
