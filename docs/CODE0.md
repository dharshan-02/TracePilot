[← TracePilot](../README.md) · [All guides](../README.md#documentation) · [Test results](TESTING.md)

# Code0 development evidence

[PR pagination](#1-pull-request-pagination) · [Graph traversal](#2-dependency-traversal) · [MongoDB deletion](#3-mongodb-deletion) · [GitHub sign-in](#4-github-sign-in) · [Reproduce](#reproduce-the-checks)

These four conversations took place in the TracePilot workspace in VS Code using the [Frigga Code0 extension](https://marketplace.visualstudio.com/items?itemName=frigga.code0). CodeZero Chat used OpenRouter's free models, switching models on some turns when a provider was busy. I gave it public code excerpts or descriptions of the behavior under review. The screenshots show the questions and answers, cropped to the editor area. Click a screenshot to open it at full size.

The chat replies were suggestions. The results below come from separate runs of TracePilot's tests. See also the [Git Tree screenshot](TESTING.md#codezero-git-tree-in-vs-code), [local indexing notes](TESTING.md#local-code0-review-evidence) and [verification record](TESTING.md).

## 1. Pull request pagination

**Question.** If a page of 20 pull requests contains only unavailable heads, can a reviewer still find a public PR on the next page?

**Review.** CodeZero identified that counting visible rows can stop pagination too early. Its initial answer assumed a Link header. I supplied TracePilot's actual JSON contract and asked for exact assertions.

[![CodeZero Chat reviewing pagination before and after clarification of the JSON response](images/code0-pagination.png)](images/code0-pagination.png)

**Outcome.** The existing [catalog handler](../server/src/github/catalog.ts) already uses the raw page length. I added a [regression test](../server/tests/unit/catalog.test.ts) with missing, private and internal heads. The first page must return `{ items: [], more: true }`. The second page has one public fixture PR numbered 21 and `more: false`. The test passed. The [picker](../client/src/components/GitHubPicker.tsx) renders navigation even when the list is empty.

## 2. Dependency traversal

**Question.** File `c` imports both `a` and `b`. File `d` imports `c`, and `a` imports `d`, creating a cycle. If `a` and `b` both change, which one does TracePilot show as the reason `d` is affected?

[![CodeZero Chat explaining the equal-distance choice and cycle guard](images/code0-graph.png)](images/code0-graph.png)

**Verification.** Both changes are two imports away from `d` through `c`. CodeZero correctly predicted that TracePilot would select `a`. The [traversal](../server/src/analysis/impact.ts) sorts changed paths alphabetically, so it processes `a` first. It marks each file when it joins the queue, which stops the cycle. The [engine test](../server/tests/unit/engine.test.ts) confirms the same result when the inputs are reversed or repeated.

**Outcome.** CodeZero suggested another breadth-first search as a reference. I used [Floyd–Warshall](../tests/verify-traversal.mjs) on the original import edges to avoid duplicating the implementation. The independent check passed 512 graphs × 7 nonempty change sets. It covers three-file graphs, including self-imports and disconnected files.

## 3. MongoDB deletion

**Question.** Which records should survive deleting a report compared with deleting its repository?

[![CodeZero Chat distinguishing analysis deletion from repository cleanup](images/code0-deletion.png)](images/code0-deletion.png)

**Outcome.** I compared the suggested assertions with the existing [MongoDB lifecycle test](../server/tests/integration/workspace.test.ts). It deletes the report first, verifies a subsequent GET returns 404, then counts the three snapshots, 30 source records and 24 dependency records still present. It creates another report before deleting the repository. That step makes a missing analysis cascade observable. The test passed with zero records left in each of the five workspace collections in the isolated test database. The [cleanup implementation](../server/src/db/workspace.ts) locates source records and dependencies by snapshot ID.

## 4. GitHub sign-in

**Question.** Which configuration values and response codes should be checked after a production domain change?

[![CodeZero Chat reviewing the authorization origin and redirect after a domain change](images/code0-oauth.png)](images/code0-oauth.png)

**Correction.** The initial answer proposed checking the Host header. The [Express write guard](../server/src/app.ts) compares the browser's Origin with the configured public origin. After I provided the exact comparison, CodeZero identified the correct 200 and 403 cases. Its suggested callback status was still inaccurate.

**Outcome.** The [OAuth handler](../server/src/auth/github.ts) redirects with **303**. I kept that assertion in the [hosted integration tests](../server/tests/integration/hosted.test.ts) and verified the exact callback path, rejection of the wrong origin, PKCE, state checks and session rotation. The provider exchange is controlled in this suite. The separate [hosted check](../tests/verify-hosted.mjs) checks the production authorization URL without granting access.

## Reproduce the checks

Use the [setup instructions](../README.md#run-locally) with a running test MongoDB service. From the repository root run the following commands.

```sh
npm run test:unit
npm run test:integration
npm run build
node tests/verify-traversal.mjs
```

The unit suite uses controlled GitHub responses so pagination and inaccessible PRs are reproducible. The integration suite uses disposable database names on a real MongoDB instance. No Code0 account or OpenRouter key is needed to reproduce these tests.
