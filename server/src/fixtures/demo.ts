import type { Source } from '../analysis/indexer.js'
export interface Revision {
  ref: string
  revision: string
  files: Source[]
  configs?: Source[]
  skipped: number
}
const baseline: Record<string, string> = {
  'src/auth/session.ts':
    'export function sessionActive(expiresAt: number, now: number) {\n  return expiresAt >= now;\n}\n',
  'src/middleware/auth.ts':
    'import { sessionActive } from "../auth/session";\nexport const authorize = (expires: number, now: number) => sessionActive(expires, now);\n',
  'src/routes/account.ts':
    'import { authorize } from "../middleware/auth";\nexport const account = (expires: number, now: number) => authorize(expires, now) ? "profile" : "guest";\n',
  'src/routes/checkout.ts':
    'import { authorize } from "../middleware/auth";\nexport const checkout = (expires: number, now: number) => authorize(expires, now) ? "checkout" : "sign-in";\n',
  'src/utils/format.ts':
    'export const formatPrice = (cents: number) => (cents / 100).toFixed(2);\n',
  'src/services/catalog.ts':
    'import { formatPrice } from "../utils/format";\nexport const label = (price: number) => "$" + formatPrice(price);\n',
  'src/routes/catalog.ts': 'export { label as catalogPrice } from "@services/catalog";\n',
  'tests/session.test.ts':
    'import { sessionActive } from "../src/auth/session";\nimport assert from "node:assert/strict";\nassert.equal(sessionActive(30, 10), true);\n',
  'tests/account.test.ts':
    'import { account } from "../src/routes/account";\nimport assert from "node:assert/strict";\nassert.equal(account(10, 20), "guest");\n',
  'tests/catalog.test.ts':
    'import { label } from "../src/services/catalog";\nimport assert from "node:assert/strict";\nassert.equal(label(125), "$1.25");\n',
}
function rev(ref: string, revision: string, changes: Record<string, string>): Revision {
  return {
    ref,
    revision,
    skipped: 0,
    configs: [
      {
        path: 'tsconfig.json',
        content: '{"compilerOptions":{"paths":{"@services/*":["./src/services/*"]}}}',
      },
    ],
    files: Object.entries({ ...baseline, ...changes }).map(([path, content]) => ({
      path,
      content,
    })),
  }
}
export function demoRevisions() {
  return [
    rev('Baseline', 'checkout-v1', {}),
    rev('Session expiry', 'checkout-v2', {
      'src/auth/session.ts': baseline['src/auth/session.ts'].replace(
        'expiresAt >= now',
        'Number.isFinite(expiresAt) && expiresAt > now',
      ),
    }),
    rev('Price formatting', 'checkout-v3', {
      'src/utils/format.ts':
        'export const formatPrice = (cents: number) => (Math.round(cents) / 100).toFixed(2);\n',
    }),
  ]
}
