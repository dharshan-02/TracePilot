import dotenv from 'dotenv'
import { fileURLToPath } from 'node:url'
dotenv.config({ path: fileURLToPath(new URL('../../.env', import.meta.url)), quiet: true })
export const mongoUri = process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/tracepilot'
export const port = Number(process.env.PORT || 4000)
export const limits = {
  files: 200,
  fileBytes: 128 * 1024,
  totalBytes: 5 * 1024 * 1024,
  edges: 10000,
  evidence: 8,
  path: 512,

  reportBytes: 2 * 1024 * 1024,
}

function configuredLimit(name: string, maximum: number) {
  const value = Number(process.env[name] ?? maximum)
  if (!Number.isSafeInteger(value) || value < 1 || value > maximum)
    throw new Error('Invalid ' + name + ' setting.')
  return value
}
export const importLimits = {
  files: configuredLimit('GITHUB_MAX_FILES', limits.files),
  fileBytes: configuredLimit('GITHUB_MAX_FILE_BYTES', limits.fileBytes),
  totalBytes: configuredLimit('GITHUB_MAX_REVISION_BYTES', limits.totalBytes),
  perMinute: configuredLimit('GITHUB_IMPORTS_PER_MINUTE', 8),
}
