import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const companyId = searchParams.get('companyId')

    const where = companyId ? { companyId } : {}

    const [
      totalPayrollRecords,
      totalBankTransactions,
      companies,
      employees,
      reconciliationStats,
      recentImports,
      payrollByMonth,
    ] = await Promise.all([
      prisma.payrollRecord.aggregate({
        where,
        _sum: { grossSalary: true, netSalary: true, tax: true },
        _count: true,
      }),
      prisma.bankTransaction.count({ where: { ...where, isSalaryPayment: true } }),
      prisma.company.count(),
      prisma.employee.count({ where: companyId ? { companyId } : {} }),
      prisma.reconciliationResult.groupBy({
        by: ['status'],
        where,
        _count: true,
      }),
      prisma.importedFile.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: 10,
        include: { company: { select: { name: true } } },
      }),
      prisma.payrollRecord.groupBy({
        by: ['payrollYear', 'payrollMonth'],
        where,
        _sum: { grossSalary: true, netSalary: true },
        _count: true,
        orderBy: [{ payrollYear: 'asc' }, { payrollMonth: 'asc' }],
        take: 12,
      }),
    ])

    const statusMap = Object.fromEntries(
      reconciliationStats.map(s => [s.status, s._count])
    )

    const totalRecords = totalPayrollRecords._count
    const matched = statusMap['matched'] || 0
    const unmatched = statusMap['unmatched'] || 0
    const partial = statusMap['partial'] || 0
    const duplicate = statusMap['duplicate'] || 0
    const mismatch = statusMap['mismatch'] || 0
    const reconciliationRate = totalRecords > 0 ? (matched / totalRecords) * 100 : 0

    return NextResponse.json({
      kpis: {
        totalGrossSalary: totalPayrollRecords._sum.grossSalary || 0,
        totalNetSalary: totalPayrollRecords._sum.netSalary || 0,
        totalTax: totalPayrollRecords._sum.tax || 0,
        employeeCount: employees,
        companyCount: companies,
        salaryTransactions: totalBankTransactions,
        reconciliationRate: Math.round(reconciliationRate * 10) / 10,
        matched,
        unmatched,
        partial,
        duplicate,
        mismatch,
        exceptions: unmatched + mismatch + duplicate,
      },
      payrollTrend: payrollByMonth.map(r => ({
        period: `${r.payrollYear}-${String(r.payrollMonth).padStart(2, '0')}`,
        grossSalary: r._sum.grossSalary || 0,
        netSalary: r._sum.netSalary || 0,
        employees: r._count,
      })),
      recentImports,
    })
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
