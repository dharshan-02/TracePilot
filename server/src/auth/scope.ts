import { AsyncLocalStorage } from 'node:async_hooks'
import { Problem } from '../lib/errors.js'
export interface Identity {
  githubLogin?: string
  owner: string
  name: string
  guest: boolean
  expires: number
}
export const scope = new AsyncLocalStorage<Identity>()
export function owned() {
  const id = scope.getStore()
  if (!id && process.env.TRACEPILOT_MODE === 'hosted')
    throw new Problem(401, 'SIGN_IN', 'Start a workspace to continue.')
  return { owner: id?.owner ?? null }
}
export function expiry() {
  const id = scope.getStore()
  return id?.guest ? { expiresAt: new Date(id.expires) } : {}
}
