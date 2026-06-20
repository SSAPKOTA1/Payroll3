import { prisma } from '@/lib/prisma'
import { detectPayrollColumns, extractPayrollMeta } from './column-detector'
import { detectPeriod } from './salary-detector'

const MONTH_MAP: Record<string, number> = {
  jan: 1, januar: 1, january: 1, jän: 1,
  feb: 2, februar: 2, february: 2,
  mar: 3, märz: 3, maerz: 3, march: 3,
  apr: 4, april: 4,
  mai: 5, may: 5,
  jun: 6, juni: 6, june: 6,
  jul: 7, juli: 7, july: 7,
  aug: 8, august: 8,
  sep: 9, sept: 9, september: 9,
  okt: 10, oktober: 10, oct: 10, october: 10,
  nov: 11, november: 11,
  dez: 12, dezember: 12, dec: 12, december: 12,
}

function parsePeriod(periodStr: string): { month: number; year: number } | null {
  const parts = periodStr.toLowerCase().split(/\s+/)
  for (const part of parts) {
    if (MONTH_MAP[part]) {
      const yearPart = parts.find(p => /^\d{4}$/.test(p))
      if (yearPart) return { month: MONTH_MAP[part], year: parseInt(yearPart) }
    }
  }
  return null
}

function parseGermanNumber(val: string): number {
  if (!val || val.trim() === '' || val.trim() === '-') return 0
  // German format: 1.234,56 -> 1234.56
  const clean = val.replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '')
  const num = parseFloat(clean)
  return isNaN(num) ? 0 : Math.abs(num)
}

export async function importPayrollRows(
  rows: Record<string, string>[],
  headerLines: string[],
  companyId: string,
  importedFileId: string
): Promise<{ imported: number; skipped: number; errors: string[] }> {
  const meta = extractPayrollMeta(headerLines)
  let defaultPeriod = meta.period ? parsePeriod(meta.period) : null

  // Also try detecting from header lines
  if (!defaultPeriod) {
    const detected = detectPeriod(headerLines)
    if (detected.month && detected.year) {
      defaultPeriod = { month: detected.month, year: detected.year }
    }
  }

  if (rows.length === 0) return { imported: 0, skipped: 0, errors: [] }

  const sampleHeaders = Object.keys(rows[0])
  const mappings = detectPayrollColumns(sampleHeaders)
  const fieldMap = Object.fromEntries(mappings.map(m => [m.targetField, m.sourceColumn]))

  let imported = 0
  let skipped = 0
  const errors: string[] = []

  for (const row of rows) {
    try {
      const empNum = (row[fieldMap.employeeNumber] || '').trim()
      const empName = (row[fieldMap.employeeName] || '').trim()

      if (!empNum && !empName) { skipped++; continue }
      if (empName.toLowerCase().includes('summen')) { skipped++; continue }

      const grossSalary = parseGermanNumber(row[fieldMap.grossSalary] || '0')
      const netSalary = parseGermanNumber(row[fieldMap.netSalary] || row[fieldMap.grossSalary] || '0')

      // Skip rows with no monetary values
      if (grossSalary === 0 && netSalary === 0) { skipped++; continue }

      // Determine period: try row data first, then default
      let month = defaultPeriod?.month ?? new Date().getMonth() + 1
      let year = defaultPeriod?.year ?? new Date().getFullYear()

      const nameParts = empName.split(/[,\s]+/).filter(Boolean)
      const lastName = nameParts[0] || ''
      const firstName = nameParts.slice(1).join(' ') || ''

      // Upsert employee
      const employee = await prisma.employee.upsert({
        where: { employeeNumber_companyId: { employeeNumber: empNum || empName, companyId } },
        create: {
          employeeNumber: empNum || empName,
          firstName,
          lastName,
          fullName: empName,
          companyId,
          iban: row[fieldMap.iban] || null,
          department: row[fieldMap.department] || null,
        },
        update: {
          fullName: empName,
          firstName,
          lastName,
          iban: row[fieldMap.iban] || null,
          department: row[fieldMap.department] || null,
        },
      })

      // Check duplicate
      const existing = await prisma.payrollRecord.findUnique({
        where: {
          companyId_employeeNumber_payrollMonth_payrollYear: {
            companyId,
            employeeNumber: empNum || empName,
            payrollMonth: month,
            payrollYear: year,
          },
        },
      })

      if (existing) { skipped++; continue }

      await prisma.payrollRecord.create({
        data: {
          companyId,
          employeeId: employee.id,
          employeeNumber: empNum || empName,
          employeeName: empName,
          department: row[fieldMap.department] || null,
          payrollMonth: month,
          payrollYear: year,
          grossSalary,
          netSalary,
          tax: parseGermanNumber(row[fieldMap.tax] || '0'),
          socialSecurity: parseGermanNumber(row[fieldMap.socialSecurity] || '0'),
          pensionEmployee: parseGermanNumber(row[fieldMap.pensionEmployee] || '0'),
          pensionEmployer: parseGermanNumber(row[fieldMap.pensionEmployer] || '0'),
          iban: row[fieldMap.iban] || null,
          costCenter: row[fieldMap.costCenter] || null,
          importedFileId,
          rawData: JSON.stringify(row),
        },
      })
      imported++
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : String(err)
      errors.push(`Row error: ${msg}`)
      skipped++
    }
  }

  return { imported, skipped, errors }
}
