import { createServer } from 'node:http'
import { once } from 'node:events'
import mongoose from 'mongoose'
import { prepareAccounts } from './auth/http.js'
import { makeApp } from './app.js'
import { hostingConfig, mongoUri, port } from './config.js'
import { prepareModels } from './db/models.js'
import { recoverInterrupted } from './db/workspace.js'

const hosted = hostingConfig()
let app: ReturnType<typeof makeApp>
let initialized = false
const server = createServer((req, res) => {
  if (initialized) return app(req, res)
  res.writeHead(503, { 'Content-Type': 'application/json' })
  res.end(JSON.stringify({ ready: false }))
})
server.requestTimeout = 100000
server.headersTimeout = 15000

try {
  // Acquire the loopback port before touching interrupted operations in MongoDB.
  server.listen(port, hosted ? '0.0.0.0' : '127.0.0.1')
  await once(server, 'listening')
  await mongoose.connect(mongoUri, {
    serverSelectionTimeoutMS: 10000,
    ...(hosted ? { dbName: 'tracepilot_demo' } : {}),
  })
  await prepareModels()
  if (hosted) await prepareAccounts()
  await recoverInterrupted(Boolean(hosted))
  if (hosted)
    setInterval(() => {
      void recoverInterrupted(true).catch(() => console.error('Workspace recovery deferred.'))
    }, 300000).unref()
  app = makeApp(hosted)
  initialized = true
  console.info('TracePilot listening in ' + (hosted ? 'hosted' : 'local') + ' mode on port ' + port)
  const close = () => {
    server.close(async () => {
      await mongoose.disconnect()
      process.exit(0)
    })
    setTimeout(() => process.exit(1), 10000).unref()
  }
  process.once('SIGINT', close)
  process.once('SIGTERM', close)
} catch (error) {
  console.error(
    error instanceof Error && 'code' in error && error.code === 'EADDRINUSE'
      ? 'TracePilot port is already in use.'
      : 'Startup failed. Check MongoDB connectivity, database permissions and configuration.',
  )
  server.close()
  await mongoose.disconnect()
  process.exitCode = 1
}
