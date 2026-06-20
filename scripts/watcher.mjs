/**
 * File Watcher Service - monitors D:\ recursively for new payroll/bank files
 * Run with: node scripts/watcher.mjs
 */

import chokidar from 'chokidar'
import path from 'path'
import fs from 'fs'

const WATCH_PATH = process.env.WATCH_PATH || 'D:\\'
const API_BASE = process.env.API_BASE || 'http://localhost:3000'
const SUPPORTED = ['.csv', '.xlsx', '.xls', '.txt']

// Track recently processed files to avoid double processing
const recentlyProcessed = new Set()

async function processFile(filePath) {
  const ext = path.extname(filePath).toLowerCase()
  if (!SUPPORTED.includes(ext)) return

  // Avoid processing files in Processed/Failed/Duplicates folders
  const normalizedPath = filePath.replace(/\\/g, '/')
  if (/\/(Processed|Failed|Duplicates)\//i.test(normalizedPath)) return

  if (recentlyProcessed.has(filePath)) return
  recentlyProcessed.add(filePath)
  setTimeout(() => recentlyProcessed.delete(filePath), 30000)

  console.log(`[Watcher] New file detected: ${filePath}`)

  // Wait a moment for file to finish writing
  await new Promise(r => setTimeout(r, 2000))

  if (!fs.existsSync(filePath)) {
    console.log(`[Watcher] File disappeared: ${filePath}`)
    return
  }

  try {
    const response = await fetch(`${API_BASE}/api/ingest`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ filePath }),
    })

    const result = await response.json()
    console.log(`[Watcher] ${filePath}: ${result.message || result.error}`)
  } catch (err) {
    console.error(`[Watcher] Failed to process ${filePath}: ${err.message}`)
  }
}

console.log(`[Watcher] Starting file watcher on: ${WATCH_PATH}`)
console.log(`[Watcher] API Base: ${API_BASE}`)

const watcher = chokidar.watch(WATCH_PATH, {
  persistent: true,
  ignoreInitial: false,
  recursive: true,
  awaitWriteFinish: {
    stabilityThreshold: 2000,
    pollInterval: 500,
  },
  ignored: [
    /node_modules/,
    /\.git/,
    /\$RECYCLE\.BIN/,
    /System Volume Information/,
  ],
})

watcher
  .on('add', processFile)
  .on('error', err => console.error(`[Watcher] Error: ${err}`))

console.log('[Watcher] Ready. Watching for files...')

process.on('SIGINT', () => {
  watcher.close()
  process.exit(0)
})
