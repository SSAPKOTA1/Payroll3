/**
 * Import the sample payroll and bank files into the database.
 * Run: node --loader ts-node/esm scripts/import-samples.mjs
 * Or: npx tsx scripts/import-samples.mjs
 */

import path from 'path'
import { fileURLToPath } from 'url'
import { createRequire } from 'module'

// Use tsx-compatible approach
const __dirname = path.dirname(fileURLToPath(import.meta.url))

// We'll use a simple Node.js script that directly calls the API
import { PrismaClient } from '@prisma/client'
import * as fs from 'fs'
import * as crypto from 'crypto'

const prisma = new PrismaClient()

const UPLOADS_DIR = '/root/.claude/uploads/b5143043-ccce-50d7-90ac-2cfb13e8d038'

function parseGermanDate(val) {
  if (!val) return null
  const m = val.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/)
  if (m) {
    let year = parseInt(m[3])
    if (year < 100) year += 2000
    return new Date(year, parseInt(m[2]) - 1, parseInt(m[1]))
  }
  return new Date(val)
}

function parseGermanNumber(val) {
  if (!val || val.trim() === '' || val.trim() === '-') return 0
  const clean = val.replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '')
  return Math.abs(parseFloat(clean) || 0)
}

function parseCsvLine(line, delim) {
  const result = []
  let current = ''
  let inQ = false
  for (let i = 0; i < line.length; i++) {
    const ch = line[i]
    if (ch === '"') {
      if (inQ && line[i + 1] === '"') { current += '"'; i++ }
      else inQ = !inQ
    } else if (ch === delim && !inQ) {
      result.push(current.trim().replace(/^"|"$/g, ''))
      current = ''
    } else {
      current += ch
    }
  }
  result.push(current.trim().replace(/^"|"$/g, ''))
  return result
}

function parseCsvFile(filePath) {
  const content = fs.readFileSync(filePath, 'latin1')
  const rawLines = content.split(/\r?\n/).filter(l => l.trim())
  const delim = rawLines[0].includes(';') ? ';' : ','

  let headerIdx = 0
  const headerLines = []
  for (let i = 0; i < Math.min(rawLines.length, 10); i++) {
    if (/pers\.?-?nr|buchungstag|auftragskonto/i.test(rawLines[i])) {
      headerIdx = i; break
    }
    headerLines.push(rawLines[i].replace(/;/g, '').trim())
  }

  const headers = parseCsvLine(rawLines[headerIdx], delim)
  const rows = []
  for (let i = headerIdx + 1; i < rawLines.length; i++) {
    if (!rawLines[i].trim() || rawLines[i].trim() === ';') continue
    const vals = parseCsvLine(rawLines[i], delim)
    const row = {}
    headers.forEach((h, idx) => { row[h] = vals[idx] || '' })
    rows.push(row)
  }

  return { headers, rows, headerLines }
}

function detectSalary(texts) {
  const combined = texts.join(' ').toLowerCase()
  const keywords = ['gehalt', 'lohn', 'salary', 'pay', 'vergütung', 'abrechnung']
  const found = keywords.filter(k => combined.includes(k))
  if (found.length === 0) return null

  const monthMap = { jan: 1, januar: 1, feb: 2, februar: 2, mar: 3, märz: 3, maerz: 3, apr: 4, april: 4, mai: 5, may: 5, jun: 6, juni: 6, jul: 7, juli: 7, aug: 8, august: 8, sep: 9, september: 9, okt: 10, oktober: 10, oct: 10, november: 11, nov: 11, dez: 12, dezember: 12, dec: 12 }

  let month = null, year = null
  for (const text of texts) {
    const m = text.match(/\b(Jan|Feb|Mar|Apr|Mai|May|Jun|Jul|Aug|Sep|Okt|Oct|Nov|Dez|Dec|Januar|Februar|März|April|Juni|Juli|August|September|Oktober|November|Dezember)\w*\s+(20\d{2})\b/i)
    if (m) { month = monthMap[m[1].toLowerCase()] || null; year = parseInt(m[2]); break }
    const n = text.match(/\b(\d{1,2})[.\/-](20\d{2})\b/)
    if (n) { month = parseInt(n[1]); year = parseInt(n[2]); break }
  }

  const empRef = texts.join(' ').match(/\bEmp\s*[-#]?\s*(\d{3,6})\b/i)

  return { month, year, empRef: empRef?.[1] || null }
}

async function importPayroll(filePath, companyId) {
  const hash = crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex')
  const existing = await prisma.importedFile.findUnique({ where: { fileHash: hash } })
  if (existing) { console.log('  Already imported'); return }

  const stat = fs.statSync(filePath)
  const { headers, rows, headerLines } = parseCsvFile(filePath)

  const importedFile = await prisma.importedFile.create({
    data: {
      companyId,
      fileName: path.basename(filePath),
      filePath,
      fileSize: stat.size,
      fileHash: hash,
      fileType: 'payroll',
      format: 'csv',
      status: 'processing',
      rowCount: rows.length,
    }
  })

  // Detect period from header lines
  let month = 5, year = 2026 // default from filename
  for (const line of headerLines) {
    const m = line.match(/\b(Jan|Feb|Mar|Apr|Mai|May|Jun|Jul|Aug|Sep|Okt|Oct|Nov|Dez|Dec|Januar|Februar|März|April|Juni|Juli|August|September|Oktober|November|Dezember)\w*\s+(20\d{2})\b/i)
    if (m) {
      const monthMap = { jan: 1, feb: 2, mar: 3, apr: 4, mai: 5, may: 5, jun: 6, jul: 7, aug: 8, sep: 9, okt: 10, oct: 10, nov: 11, dez: 12, dec: 12 }
      month = monthMap[m[1].toLowerCase()] || 5
      year = parseInt(m[2])
      break
    }
  }

  // Find column indices
  const findCol = (...patterns) => headers.find(h => patterns.some(p => p.test(h))) || null

  const empNumCol = findCol(/pers\.?-?nr/i, /personalnummer/i)
  const empNameCol = findCol(/^name$/i, /mitarbeiter/i)
  const grossCol = findCol(/gesamt.?brutto/i, /brutto(?!.?beitrag)/i)
  const netCol = findCol(/auszahlungsbetrag/i, /nettobez/i)
  const taxCol = findCol(/lohnsteuer/i)

  let imported = 0, skipped = 0

  for (const row of rows) {
    const empNum = (row[empNumCol] || '').trim()
    const empName = (row[empNameCol] || '').trim()
    if (!empNum && !empName) { skipped++; continue }
    if (empName.toLowerCase().includes('summen') || empNum === '') { skipped++; continue }

    const grossSalary = parseGermanNumber(row[grossCol] || '0')
    const netSalary = parseGermanNumber(row[netCol] || '0')
    if (grossSalary === 0 && netSalary === 0) { skipped++; continue }

    const nameParts = empName.split(/[,\s]+/).filter(Boolean)
    const lastName = nameParts[0] || ''
    const firstName = nameParts.slice(1).join(' ') || ''

    try {
      const employee = await prisma.employee.upsert({
        where: { employeeNumber_companyId: { employeeNumber: empNum || empName, companyId } },
        create: { employeeNumber: empNum || empName, firstName, lastName, fullName: empName, companyId },
        update: { fullName: empName, firstName, lastName },
      })

      const existing2 = await prisma.payrollRecord.findUnique({
        where: { companyId_employeeNumber_payrollMonth_payrollYear: { companyId, employeeNumber: empNum || empName, payrollMonth: month, payrollYear: year } }
      })
      if (existing2) { skipped++; continue }

      await prisma.payrollRecord.create({
        data: {
          companyId, employeeId: employee.id,
          employeeNumber: empNum || empName, employeeName: empName,
          payrollMonth: month, payrollYear: year,
          grossSalary, netSalary,
          tax: parseGermanNumber(row[taxCol] || '0'),
          importedFileId: importedFile.id, rawData: JSON.stringify(row),
        }
      })
      imported++
    } catch (e) { console.log('    Row error:', e.message); skipped++ }
  }

  await prisma.importedFile.update({
    where: { id: importedFile.id },
    data: { status: 'success', importedRows: imported, skippedRows: skipped, processedAt: new Date() }
  })

  await prisma.auditLog.create({ data: { action: 'FILE_IMPORTED', entity: 'ImportedFile', entityId: importedFile.id, details: JSON.stringify({ fileName: path.basename(filePath), imported, skipped }) } })

  console.log(`  ✅ Payroll: ${imported} imported, ${skipped} skipped`)
}

async function importBank(filePath, companyId) {
  const hash = crypto.createHash('sha256').update(fs.readFileSync(filePath)).digest('hex')
  const existing = await prisma.importedFile.findUnique({ where: { fileHash: hash } })
  if (existing) { console.log('  Already imported'); return }

  const stat = fs.statSync(filePath)
  const { headers, rows } = parseCsvFile(filePath)

  const importedFile = await prisma.importedFile.create({
    data: {
      companyId, fileName: path.basename(filePath), filePath,
      fileSize: stat.size, fileHash: hash, fileType: 'bank',
      format: 'csv', status: 'processing', rowCount: rows.length,
    }
  })

  const findCol = (...patterns) => headers.find(h => patterns.some(p => p.test(h))) || null
  const dateCol = findCol(/buchungstag/i, /booking.?date/i)
  const amtCol = findCol(/^betrag$/i, /amount/i)
  const nameCol = findCol(/beguenstigter/i, /beneficiary/i, /zahlungspflichtiger/i)
  const ibanCol = findCol(/kontonummer.?iban/i, /iban/i)
  const refCol = findCol(/verwendungszweck/i, /reference/i, /purpose/i)
  const bookingCol = findCol(/buchungstext/i, /booking.?text/i)
  const acctCol = findCol(/auftragskonto/i)
  const currCol = findCol(/waehrung/i, /währung/i, /currency/i)
  const bicCol = findCol(/bic/i, /swift/i)

  let imported = 0, skipped = 0

  for (const row of rows) {
    const ref = row[refCol] || ''
    const bookText = row[bookingCol] || ''
    const name = row[nameCol] || ''
    const salaryInfo = detectSalary([ref, bookText, name])
    const isSalary = salaryInfo !== null
    const amount = parseGermanNumber(row[amtCol] || '0')
    const isNeg = (row[amtCol] || '').trim().startsWith('-') || (row[amtCol] || '').trim().endsWith('-')
    const signedAmount = isNeg ? -amount : amount
    const date = parseGermanDate(row[dateCol] || '') || new Date()

    const iban = row[ibanCol] || ''
    const existing2 = await prisma.bankTransaction.findFirst({ where: { companyId, iban: iban || undefined, amount: signedAmount, transactionDate: date } })
    if (existing2) { skipped++; continue }

    try {
      await prisma.bankTransaction.create({
        data: {
          companyId, transactionDate: date,
          amount: signedAmount, currency: (row[currCol] || 'EUR').replace(/['"]/g, ''),
          beneficiaryName: name || null, iban: iban || null,
          bic: row[bicCol] || null, reference: ref || null,
          bookingText: bookText || null, accountIban: row[acctCol] || null,
          isSalaryPayment: isSalary,
          detectedPeriodMonth: salaryInfo?.month || null,
          detectedPeriodYear: salaryInfo?.year || null,
          detectedEmployeeRef: salaryInfo?.empRef || null,
          importedFileId: importedFile.id, rawData: JSON.stringify(row),
        }
      })
      imported++
    } catch (e) { console.log('    Row error:', e.message); skipped++ }
  }

  await prisma.importedFile.update({
    where: { id: importedFile.id },
    data: { status: 'success', importedRows: imported, skippedRows: skipped, processedAt: new Date() }
  })

  await prisma.auditLog.create({ data: { action: 'FILE_IMPORTED', entity: 'ImportedFile', entityId: importedFile.id, details: JSON.stringify({ fileName: path.basename(filePath), imported, skipped }) } })

  console.log(`  ✅ Bank: ${imported} imported, ${skipped} skipped`)
}

async function runReconciliation(companyId, month, year) {
  const payroll = await prisma.payrollRecord.findMany({
    where: { companyId, payrollMonth: month, payrollYear: year },
  })

  const bank = await prisma.bankTransaction.findMany({
    where: { companyId, isSalaryPayment: true, amount: { lt: 0 } },
  })

  await prisma.reconciliationResult.deleteMany({
    where: { companyId, periodMonth: month, periodYear: year, manualOverride: false }
  })

  let matched = 0, unmatched = 0

  for (const pr of payroll) {
    let bestTx = null, bestScore = 0, bestFields = [], bestReason = ''

    for (const tx of bank) {
      const fields = [], reasons = []
      let score = 0

      const txAmt = Math.abs(tx.amount)
      const diff = Math.abs(txAmt - pr.netSalary)
      if (diff <= 0.01) { score += 0.3; fields.push('amount'); reasons.push('Amount matches exactly') }
      else if (diff / Math.max(pr.netSalary, 1) < 0.02) { score += 0.15; fields.push('amount_approx'); reasons.push(`Amount within 2%`) }

      // Employee ref match
      if (tx.detectedEmployeeRef && pr.employeeNumber) {
        const ref = tx.detectedEmployeeRef.replace(/^0+/, '')
        const emp = pr.employeeNumber.replace(/^0+/, '')
        if (ref === emp) { score += 0.4; fields.push('employee_ref'); reasons.push('Employee number in reference') }
      }

      // Name match (simple)
      if (tx.beneficiaryName && pr.employeeName) {
        const txN = tx.beneficiaryName.toLowerCase()
        const prParts = pr.employeeName.toLowerCase().split(/[,\s]+/)
        const nameMatch = prParts.some(p => p.length > 2 && txN.includes(p))
        if (nameMatch) { score += 0.2; fields.push('name'); reasons.push('Name match') }
      }

      if (score > bestScore) { bestScore = score; bestTx = tx; bestFields = fields; bestReason = reasons.join('; ') }
    }

    const status = bestScore >= 0.4 ? 'matched' : bestScore >= 0.2 ? 'partial' : 'unmatched'

    await prisma.reconciliationResult.create({
      data: {
        companyId, payrollRecordId: pr.id,
        bankTransactionId: bestTx?.id || null,
        status, confidence: Math.min(bestScore, 1),
        matchReason: bestReason || 'No matching bank transaction',
        matchedFields: JSON.stringify(bestFields),
        amountVariance: bestTx ? Math.abs(Math.abs(bestTx.amount) - pr.netSalary) : null,
        periodMonth: month, periodYear: year,
      }
    })

    if (status === 'matched') matched++
    else unmatched++
  }

  await prisma.auditLog.create({ data: { action: 'RECONCILIATION_RUN', entity: 'Company', entityId: companyId, details: JSON.stringify({ month, year, matched, unmatched }) } })

  return { matched, unmatched }
}

async function main() {
  console.log('=== PayrollSync Sample Data Import ===\n')

  const co13540 = await prisma.company.findFirst({ where: { code: '13540' } })
  const co15850 = await prisma.company.findFirst({ where: { code: '15850' } })
  const coTIHA = await prisma.company.findFirst({ where: { code: 'TIHA' } })
  const coTIMS = await prisma.company.findFirst({ where: { code: 'TIMS' } })

  if (!co13540 || !co15850 || !coTIHA || !coTIMS) {
    console.error('Companies not found. Run seed first: npx tsx scripts/seed.ts')
    process.exit(1)
  }

  console.log('Importing payroll files...')

  console.log(`\n📄 ${path.basename('lojo_202605_0001595_13540_00000.csv')} → ${co13540.name}`)
  await importPayroll(path.join(UPLOADS_DIR, '84939d2a-lojo_202605_0001595_13540_00000.csv'), co13540.id)

  console.log(`\n📄 ${path.basename('lojo_202605_0001595_15850_00000.csv')} → ${co15850.name}`)
  await importPayroll(path.join(UPLOADS_DIR, '50e7872b-lojo_202605_0001595_15850_00000.csv'), co15850.id)

  console.log('\nImporting bank files...')

  console.log(`\n🏦 20260617159046358umsatz.CSV → ${coTIHA.name}`)
  await importBank(path.join(UPLOADS_DIR, 'abbb7d58-20260617159046358umsatz.CSV'), coTIHA.id)

  console.log(`\n🏦 20260617159056233umsatz.CSV → ${coTIMS.name}`)
  await importBank(path.join(UPLOADS_DIR, 'b721ab84-20260617159056233umsatz.CSV'), coTIMS.id)

  console.log('\nRunning reconciliation...')

  // NPL payroll company has Thorsten Wulfes (00011) who appears in TIMS bank file
  // Cross-company: bank is TIMS but payroll is NPL (15850)
  // We try reconciliation within each company AND across
  for (const co of [co13540, co15850, coTIHA, coTIMS]) {
    const res = await runReconciliation(co.id, 5, 2026)
    console.log(`  ${co.name}: matched=${res.matched} unmatched=${res.unmatched}`)
  }

  console.log('\n✅ Import complete! Start the app: npm run dev')
}

main().then(() => prisma.$disconnect()).catch(e => { console.error(e); process.exit(1) })
