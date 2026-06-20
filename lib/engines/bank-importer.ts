import { prisma } from '@/lib/prisma'
import { detectBankColumns } from './column-detector'
import { detectSalaryPayment } from './salary-detector'

function parseGermanDate(val: string): Date | null {
  if (!val) return null
  // DD.MM.YY or DD.MM.YYYY
  const m = val.trim().match(/^(\d{1,2})\.(\d{1,2})\.(\d{2,4})$/)
  if (m) {
    let year = parseInt(m[3])
    if (year < 100) year += 2000
    return new Date(year, parseInt(m[2]) - 1, parseInt(m[1]))
  }
  const d = new Date(val)
  return isNaN(d.getTime()) ? null : d
}

function parseGermanAmount(val: string): number {
  if (!val) return 0
  const clean = val.replace(/\./g, '').replace(',', '.').replace(/[^0-9.-]/g, '')
  return parseFloat(clean) || 0
}

export async function importBankRows(
  rows: Record<string, string>[],
  companyId: string,
  importedFileId: string
): Promise<{ imported: number; skipped: number; errors: string[] }> {
  if (rows.length === 0) return { imported: 0, skipped: 0, errors: [] }

  const sampleHeaders = Object.keys(rows[0])
  const mappings = detectBankColumns(sampleHeaders)
  const fieldMap = Object.fromEntries(mappings.map(m => [m.targetField, m.sourceColumn]))

  let imported = 0
  let skipped = 0
  const errors: string[] = []

  for (const row of rows) {
    try {
      const amountRaw = row[fieldMap.amount] || '0'
      const amount = parseGermanAmount(amountRaw)
      const dateRaw = row[fieldMap.transactionDate] || ''
      const transactionDate = parseGermanDate(dateRaw) || new Date()

      // We import all transactions including income (+) but focus on outgoing salary payments
      const reference = row[fieldMap.reference] || ''
      const bookingText = row[fieldMap.bookingText] || ''
      const beneficiaryName = row[fieldMap.beneficiaryName] || ''
      const accountIban = row[fieldMap.accountIban] || ''
      const iban = row[fieldMap.iban] || ''

      // Detect if this is a salary payment
      const detection = detectSalaryPayment([reference, bookingText, beneficiaryName])

      // Duplicate check: same IBAN, amount, date, reference
      const existing = await prisma.bankTransaction.findFirst({
        where: {
          companyId,
          iban: iban || undefined,
          amount,
          transactionDate,
          reference: reference || undefined,
        },
      })
      if (existing) { skipped++; continue }

      await prisma.bankTransaction.create({
        data: {
          companyId,
          transactionDate,
          bookingDate: parseGermanDate(row[fieldMap.bookingText] || dateRaw) || transactionDate,
          amount,
          currency: row[fieldMap.currency]?.replace(/["']/g, '') || 'EUR',
          beneficiaryName: beneficiaryName || null,
          iban: iban || null,
          bic: row[fieldMap.bic] || null,
          reference: reference || null,
          bookingText: bookingText || null,
          accountIban: accountIban || null,
          isSalaryPayment: detection.isSalary,
          detectedPeriodMonth: detection.period.month,
          detectedPeriodYear: detection.period.year,
          detectedEmployeeRef: detection.employeeRef,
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
