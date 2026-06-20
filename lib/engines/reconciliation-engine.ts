import { prisma } from '@/lib/prisma'
import { matchNames } from './name-matcher'

const AMOUNT_TOLERANCE = 0.01 // 1 cent tolerance

export interface ReconciliationMatch {
  payrollRecordId: string
  bankTransactionId: string
  status: 'matched' | 'partial' | 'mismatch' | 'duplicate'
  confidence: number
  matchReason: string
  matchedFields: string[]
  amountVariance: number
}

export async function runReconciliation(
  companyId: string,
  month: number,
  year: number
): Promise<{ matched: number; unmatched: number; duplicates: number; errors: string[] }> {
  const errors: string[] = []

  // Get payroll records for this period
  const payrollRecords = await prisma.payrollRecord.findMany({
    where: { companyId, payrollMonth: month, payrollYear: year },
    include: { employee: true },
  })

  // Get bank transactions for this period (salary payments)
  const bankTransactions = await prisma.bankTransaction.findMany({
    where: {
      companyId,
      isSalaryPayment: true,
      detectedPeriodMonth: month,
      detectedPeriodYear: year,
      amount: { lt: 0 }, // outgoing payments are negative in German bank statements
    },
  })

  // Clear existing reconciliation results for this period
  await prisma.reconciliationResult.deleteMany({
    where: {
      companyId,
      periodMonth: month,
      periodYear: year,
      manualOverride: false,
    },
  })

  const usedBankIds = new Set<string>()
  const matchedPayrollIds = new Set<string>()
  let duplicates = 0

  for (const payroll of payrollRecords) {
    const candidates: Array<{ tx: typeof bankTransactions[0]; score: number; fields: string[]; reason: string }> = []

    for (const tx of bankTransactions) {
      const matchedFields: string[] = []
      let score = 0
      const reasons: string[] = []

      // 1. IBAN match (strongest signal)
      if (payroll.iban && tx.iban && payroll.iban === tx.iban) {
        score += 0.5
        matchedFields.push('iban')
        reasons.push('IBAN matches')
      }

      // 2. Amount match (exact net salary - bank amounts are negative for outgoing)
      const txAmount = Math.abs(tx.amount)
      const amountDiff = Math.abs(txAmount - payroll.netSalary)
      if (amountDiff <= AMOUNT_TOLERANCE) {
        score += 0.3
        matchedFields.push('amount')
        reasons.push('Amount matches exactly')
      } else if (amountDiff / payroll.netSalary < 0.02) {
        score += 0.15
        matchedFields.push('amount_approx')
        reasons.push(`Amount within 2% (diff: ${amountDiff.toFixed(2)})`)
      }

      // 3. Name match
      if (tx.beneficiaryName && payroll.employeeName) {
        const nameMatch = matchNames(payroll.employeeName, tx.beneficiaryName)
        if (nameMatch.score >= 0.9) {
          score += 0.2 * nameMatch.score
          matchedFields.push('name')
          reasons.push(`Name match (${nameMatch.strategy}, ${(nameMatch.score * 100).toFixed(0)}%)`)
        }
      }

      // 4. Employee ref match in bank reference
      if (tx.detectedEmployeeRef && payroll.employeeNumber) {
        const ref = tx.detectedEmployeeRef.replace(/^0+/, '')
        const empNum = payroll.employeeNumber.replace(/^0+/, '')
        if (ref === empNum) {
          score += 0.4
          matchedFields.push('employee_ref')
          reasons.push('Employee number in bank reference')
        }
      }

      if (score > 0.2) {
        candidates.push({
          tx,
          score: Math.min(score, 1.0),
          fields: matchedFields,
          reason: reasons.join('; '),
        })
      }
    }

    // Sort by score
    candidates.sort((a, b) => b.score - a.score)

    if (candidates.length === 0) {
      // Unmatched payroll record
      await prisma.reconciliationResult.create({
        data: {
          companyId,
          payrollRecordId: payroll.id,
          status: 'unmatched',
          confidence: 0,
          matchReason: 'No matching bank transaction found',
          matchedFields: '[]',
          periodMonth: month,
          periodYear: year,
        },
      })
      continue
    }

    const best = candidates[0]

    // Check if this bank tx already matched another payroll record (duplicate)
    if (usedBankIds.has(best.tx.id)) {
      duplicates++
      await prisma.reconciliationResult.create({
        data: {
          companyId,
          payrollRecordId: payroll.id,
          bankTransactionId: best.tx.id,
          status: 'duplicate',
          confidence: best.score,
          matchReason: 'Duplicate: bank transaction already matched to another payroll record',
          matchedFields: JSON.stringify(best.fields),
          amountVariance: Math.abs(Math.abs(best.tx.amount) - payroll.netSalary),
          periodMonth: month,
          periodYear: year,
        },
      })
      continue
    }

    usedBankIds.add(best.tx.id)
    matchedPayrollIds.add(payroll.id)

    const txAmount = Math.abs(best.tx.amount)
    const amountVariance = Math.abs(txAmount - payroll.netSalary)
    const status = best.score >= 0.7 ? 'matched' : amountVariance > 0.01 ? 'mismatch' : 'partial'

    await prisma.reconciliationResult.create({
      data: {
        companyId,
        payrollRecordId: payroll.id,
        bankTransactionId: best.tx.id,
        status,
        confidence: best.score,
        matchReason: best.reason,
        matchedFields: JSON.stringify(best.fields),
        amountVariance,
        periodMonth: month,
        periodYear: year,
      },
    })
  }

  // Mark unmatched bank transactions
  for (const tx of bankTransactions) {
    if (!usedBankIds.has(tx.id)) {
      await prisma.reconciliationResult.create({
        data: {
          companyId,
          bankTransactionId: tx.id,
          status: 'unmatched',
          confidence: 0,
          matchReason: 'Bank transaction not matched to any payroll record',
          matchedFields: '[]',
          periodMonth: month,
          periodYear: year,
        },
      }).catch(() => {}) // might already exist
    }
  }

  return {
    matched: matchedPayrollIds.size,
    unmatched: payrollRecords.length - matchedPayrollIds.size,
    duplicates,
    errors,
  }
}
