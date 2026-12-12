import mongoose from 'mongoose'
export default async function cleanup() {
  const name = process.env.TRACEPILOT_E2E_DB
  if (!name || !/^tracepilot_e2e_[a-f0-9]{32}$/.test(name)) throw new Error('Unsafe test DB name')
  await mongoose.connect(process.env.TEST_MONGODB_URI ?? 'mongodb://127.0.0.1:27017', {
    dbName: name,
  })
  try {
    if (mongoose.connection.name === name) await mongoose.connection.dropDatabase()
  } finally {
    await mongoose.disconnect()
  }
}
