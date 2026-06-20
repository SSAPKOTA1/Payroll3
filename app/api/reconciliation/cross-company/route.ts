import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { matchNames } from '@/lib/engines/name-matcher'

// Cross-company reconciliation: bank transactions in one company may pay employees of another
export async function POST(req: NextRequest) {
  try {
    const { month, year } = await req.json()
    if (!month || !year) {
      return NextResponse.json({ error: 'month and year required' }, { status: 400 })
    }

    const payrollRecords = await prisma.payrollRecord.findMany({
      where: { payrollMonth: month, payrollYear: year },
      include: { company: true },
    })

    const bankTransactions = await prisma.bankTransaction.findMany({
      where: {
        isSalaryPayment: true,
        amount: { lt: 0 },
        OR: [
          { detectedPeriodMonth: month, detectedPeriodYear: year },
          { detectedPeriodMonth: null },
        ],
      },
      include: { company: true },
    })

    // Clear existing cross-company results
    await prisma.reconciliationResult.deleteMany({
      where: { periodMonth: month, periodYear: year, manualOverride: false },
    })

    const usedBankIds = new Set<string>()
    let totalMatched = 0
    let totalUnmatched = 0

    for (const pr of payrollRecords) {
      let bestTx = null as typeof bankTransactions[0] | null
      let bestScore = 0
      const bestFields: string[] = []
      let bestReason = ''

      for (const tx of bankTransactions) {
        let score = 0
        const fields: string[] = []
        const reasons: string[] = []

        const txAmt = Math.abs(tx.amount)
        const diff = Math.abs(txAmt - pr.netSalary)

        if (diff <= 0.01) {
          score += 0.3; fields.push('amount'); reasons.push('Exact amount match')
        } else if (pr.netSalary > 0 && diff / pr.netSalary < 0.02) {
          score += 0.15; fields.push('amount_approx'); reasons.push(`Amount within 2%`)
        }

        // Employee number in bank reference
        if (tx.detectedEmployeeRef && pr.employeeNumber) {
          const ref = tx.detectedEmployeeRef.replace(/^0+/, '')
          const emp = pr.employeeNumber.replace(/^0+/, '')
          if (ref === emp) {
            score += 0.4; fields.push('employee_ref')
            reasons.push(`Employee number ${emp} in bank reference`)
          }
        }

        // Name match
        if (tx.beneficiaryName && pr.employeeName) {
          const nm = matchNames(pr.employeeName, tx.beneficiaryName)
          if (nm.score >= 0.7) {
            score += nm.score * 0.25; fields.push('name')
            reasons.push(`Name match: ${nm.strategy} (${Math.round(nm.score * 100)}%)`)
          }
        }

        if (score > bestScore && score > 0.25) {
          bestScore = score
          bestTx = tx
          bestFields.splice(0, bestFields.length, ...fields)
          bestReason = reasons.join('; ')
        }
      }

      if (bestTx && !usedBankIds.has(bestTx.id)) {
        usedBankIds.add(bestTx.id)
        const amtVariance = Math.abs(Math.abs(bestTx.amount) - pr.netSalary)
        const status = bestScore >= 0.6 ? 'matched' : 'partial'

        await prisma.reconciliationResult.create({
          data: {
            companyId: pr.companyId,
            payrollRecordId: pr.id,
            bankTransactionId: bestTx.id,
            status,
            confidence: Math.min(bestScore, 1),
            matchReason: bestReason + (bestTx.companyId !== pr.companyId ? ` (cross-company: bank=${bestTx.company.name})` : ''),
            matchedFields: JSON.stringify(bestFields),
            amountVariance: amtVariance,
            periodMonth: month,
            periodYear: year,
          },
        })
        totalMatched++
      } else {
        await prisma.reconciliationResult.create({
          data: {
            companyId: pr.companyId,
            payrollRecordId: pr.id,
            status: 'unmatched',
            confidence: 0,
            matchReason: 'No matching bank transaction found across all companies',
            matchedFields: '[]',
            periodMonth: month,
            periodYear: year,
          },
        })
        totalUnmatched++
      }
    }

    await prisma.auditLog.create({
      data: {
        action: 'CROSS_COMPANY_RECONCILIATION',
        details: JSON.stringify({ month, year, matched: totalMatched, unmatched: totalUnmatched }),
      },
    })

    return NextResponse.json({ matched: totalMatched, unmatched: totalUnmatched })
  } catch (err: unknown) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
