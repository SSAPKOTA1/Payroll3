import * as fs from 'fs'
import * as crypto from 'crypto'
import * as path from 'path'

export interface ParsedFile {
  fileName: string
  filePath: string
  format: string
  fileSize: number
  fileHash: string
  headerLines: string[]
  headers: string[]
  rows: Record<string, string>[]
  rawLines: string[]
}

export function hashFile(filePath: string): string {
  const content = fs.readFileSync(filePath)
  return crypto.createHash('sha256').update(content).digest('hex')
}

export async function parseFile(filePath: string): Promise<ParsedFile> {
  const fileName = path.basename(filePath)
  const ext = path.extname(fileName).toLowerCase()
  const fileSize = fs.statSync(filePath).size
  const fileHash = hashFile(filePath)

  if (ext === '.csv' || ext === '.txt') {
    return parseCsvFile(filePath, fileName, fileSize, fileHash, ext.slice(1))
  } else if (ext === '.xlsx' || ext === '.xls') {
    return parseExcelFile(filePath, fileName, fileSize, fileHash)
  }

  throw new Error(`Unsupported file format: ${ext}`)
}

function detectDelimiter(lines: string[]): string {
  const sample = lines.slice(0, 5).join('\n')
  const semicolons = (sample.match(/;/g) || []).length
  const commas = (sample.match(/,/g) || []).length
  const tabs = (sample.match(/\t/g) || []).length
  if (semicolons > commas && semicolons > tabs) return ';'
  if (tabs > commas) return '\t'
  return ','
}

function parseCsvLine(line: string, delimiter: string): string[] {
  const result: string[] = []
  let current = ''
  let inQuotes = false

  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQuotes && line[i + 1] === '"') { current += '"'; i++ }
      else inQuotes = !inQuotes
    } else if (ch === delimiter && !inQuotes) {
      result.push(current.trim().replace(/^"|"$/g, ''))
      current = ''
    } else {
      current += ch
    }
  }
  result.push(current.trim().replace(/^"|"$/g, ''))
  return result
}

function parseCsvFile(
  filePath: string,
  fileName: string,
  fileSize: number,
  fileHash: string,
  format: string
): ParsedFile {
  const rawContent = fs.readFileSync(filePath, 'latin1') // Handle German encoding
  const rawLines = rawContent.split(/\r?\n/).filter(l => l.trim())

  const delimiter = detectDelimiter(rawLines)

  // For German payroll files, find the header row (contains "Pers.-Nr." or "Name")
  let headerLineIdx = 0
  const headerLines: string[] = []

  for (let i = 0; i < Math.min(rawLines.length, 10); i++) {
    const line = rawLines[i]
    // Check if this looks like a data header row
    if (/pers\.?-?nr|name|buchungstag|auftragskonto|employee.?id/i.test(line)) {
      headerLineIdx = i
      break
    }
    headerLines.push(line.replace(/;/g, '').trim())
  }

  const headerRow = rawLines[headerLineIdx]
  const headers = parseCsvLine(headerRow, delimiter)

  const rows: Record<string, string>[] = []
  for (let i = headerLineIdx + 1; i < rawLines.length; i++) {
    const line = rawLines[i]
    if (!line.trim() || line.trim() === ';') continue
    const values = parseCsvLine(line, delimiter)
    const row: Record<string, string> = {}
    headers.forEach((h, idx) => { row[h] = values[idx] || '' })
    rows.push(row)
  }

  return { fileName, filePath, format, fileSize, fileHash, headerLines, headers, rows, rawLines }
}

function parseExcelFile(
  filePath: string,
  fileName: string,
  fileSize: number,
  fileHash: string
): ParsedFile {
  // Dynamic import to avoid SSR issues
  // eslint-disable-next-line @typescript-eslint/no-require-imports
  const XLSX = require('xlsx')
  const workbook = XLSX.readFile(filePath)
  const sheet = workbook.Sheets[workbook.SheetNames[0]]
  const data: string[][] = XLSX.utils.sheet_to_json(sheet, { header: 1, raw: false })

  const headerLines: string[] = []
  let headerIdx = 0

  for (let i = 0; i < Math.min(data.length, 10); i++) {
    const row = data[i]
    const rowStr = row.join(' ')
    if (/pers\.?-?nr|name|buchungstag|employee.?id/i.test(rowStr)) {
      headerIdx = i
      break
    }
    headerLines.push(rowStr)
  }

  const headers = (data[headerIdx] || []).map(String)
  const rows: Record<string, string>[] = []

  for (let i = headerIdx + 1; i < data.length; i++) {
    const values = data[i]
    if (!values || values.every(v => !v)) continue
    const row: Record<string, string> = {}
    headers.forEach((h, idx) => { row[h] = values[idx] != null ? String(values[idx]) : '' })
    rows.push(row)
  }

  return { fileName, filePath, format: 'xlsx', fileSize, fileHash, headerLines, headers, rows, rawLines: [] }
}
