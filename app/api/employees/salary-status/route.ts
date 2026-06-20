import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { matchNames } from '@/lib/engines/name-matcher'

// For each employee+period: payroll amounts + best matching bank payment + status
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url)
  const companyId = searchParams.get('companyId') || undefined
  const month = searchParams.get('month') ? parseInt(searchParams.get('month')!) : undefined
  const year  = searchParams.get('year')  ? parseInt(searchParams.get('year')!)  : undefined
  const search = searchParams.get('search') || ''

  try {
    // 1. Get payroll records for the filters
    const payrollWhere: Record<string, unknown> = {}
    if (companyId) payrollWhere.companyId = companyId
    if (month)     payrollWhere.payrollMonth = month
    if (year)      payrollWhere.payrollYear  = year
    if (search)    payrollWhere.employeeName = { contains: search }

    const payrollRecords = await prisma.payrollRecord.findMany({
      where: payrollWhere,
      include: {
        company:  { select: { name: true, code: true } },
        employee: { select: { iban: true } },
      },
      orderBy: [{ payrollYear: 'desc' }, { payrollMonth: 'desc' }, { employeeName: 'asc' }],
    })

    if (payrollRecords.length === 0) {
      return NextResponse.json([])
    }

    // 2. Get ALL bank transactions flagged as salary payments (search across all companies
    //    because bank account may belong to a different legal entity)
    const allSalaryTx = await prisma.bankTransaction.findMany({
      where: { isSalaryPayment: true, amount: { lt: 0 } },
      include: { company: { select: { name: true } } },
    })

    // 3. For each payroll record find the best bank match
    const rows = payrollRecords.map(pr => {
      let bestTx: typeof allSalaryTx[0] | null = null
      let bestScore = 0
      let matchMethod = ''

      for (const tx of allSalaryTx) {
        // Only consider transactions whose detected period matches the payroll period
        const periodOk =
          (tx.detectedPeriodMonth === pr.payrollMonth && tx.detectedPeriodYear === pr.payrollYear) ||
          (tx.detectedPeriodMonth === null) // period unknown — still consider by amount/name

        if (!periodOk) continue

        let score = 0
        const methods: string[] = []

        // Employee number in bank reference
        if (tx.detectedEmployeeRef) {
          const ref = tx.detectedEmployeeRef.replace(/^0+/, '')
          const emp = pr.employeeNumber.replace(/^0+/, '')
          if (ref === emp) { score += 0.5; methods.push(`Emp#${pr.employeeNumber}`) }
        }

        // IBAN match
        if (pr.employee?.iban && tx.iban && pr.employee.iban === tx.iban) {
          score += 0.4; methods.push('IBAN')
        }

        // Name match
        if (tx.beneficiaryName) {
          const nm = matchNames(pr.employeeName, tx.beneficiaryName)
          if (nm.score >= 0.7) { score += nm.score * 0.3; methods.push(`name(${Math.round(nm.score*100)}%)`) }
        }

        // Amount match (net salary)
        const txAmt = Math.abs(tx.amount)
        const diff  = Math.abs(txAmt - pr.netSalary)
        if (diff <= 0.01)                              { score += 0.25; methods.push('exact€') }
        else if (pr.netSalary > 0 && diff / pr.netSalary < 0.05) { score += 0.1;  methods.push('~€') }

        if (score > bestScore) {
          bestScore = score; bestTx = tx
          matchMethod = methods.join(' + ')
        }
      }

      // Compute payment status
      const paidAmount = bestTx ? Math.abs(bestTx.amount) : 0
      const netSalary  = pr.netSalary

      let status: 'paid' | 'underpaid' | 'overpaid' | 'not_paid'
      let variance = 0

      if (!bestTx || bestScore < 0.2) {
        status = 'not_paid'
      } else {
        variance = paidAmount - netSalary
        if (Math.abs(variance) <= 0.01)       status = 'paid'
        else if (variance < 0)                status = 'underpaid'
        else                                  status = 'overpaid'
      }

      return {
        employeeNumber:  pr.employeeNumber,
        employeeName:    pr.employeeName,
        companyName:     pr.company.name,
        companyCode:     pr.company.code,
        payrollMonth:    pr.payrollMonth,
        payrollYear:     pr.payrollYear,
        grossSalary:     pr.grossSalary,
        netSalary:       pr.netSalary,
        tax:             pr.tax,
        // Bank side
        bankAmount:      bestTx ? Math.abs(bestTx.amount) : null,
        bankDate:        bestTx ? bestTx.transactionDate  : null,
        bankBeneficiary: bestTx ? bestTx.beneficiaryName  : null,
        bankReference:   bestTx ? bestTx.reference        : null,
        bankCompany:     bestTx ? bestTx.company.name     : null,
        bankPeriodMonth: bestTx ? bestTx.detectedPeriodMonth : null,
        bankPeriodYear:  bestTx ? bestTx.detectedPeriodYear  : null,
        matchScore:      bestScore,
        matchMethod,
        // Status
        status,
        variance,
      }
    })

    return NextResponse.json(rows)
  } catch (err: unknown) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
