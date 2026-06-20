import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'
import { runReconciliation } from '@/lib/engines/reconciliation-engine'

export async function POST(req: NextRequest) {
  try {
    const { companyId, month, year } = await req.json()
    if (!companyId || !month || !year) {
      return NextResponse.json({ error: 'companyId, month, year required' }, { status: 400 })
    }
    const result = await runReconciliation(companyId, month, year)
    return NextResponse.json(result)
  } catch (err: unknown) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const companyId = searchParams.get('companyId')
    const month = searchParams.get('month')
    const year = searchParams.get('year')
    const page = parseInt(searchParams.get('page') || '1')
    const limit = parseInt(searchParams.get('limit') || '50')

    const where = {
      ...(companyId && { companyId }),
      ...(month && { periodMonth: parseInt(month) }),
      ...(year && { periodYear: parseInt(year) }),
    }

    const [results, total] = await Promise.all([
      prisma.reconciliationResult.findMany({
        where,
        include: {
          payrollRecord: { select: { employeeName: true, netSalary: true, employeeNumber: true } },
          bankTransaction: { select: { beneficiaryName: true, amount: true, transactionDate: true } },
          company: { select: { name: true } },
        },
        orderBy: { createdAt: 'desc' },
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.reconciliationResult.count({ where }),
    ])

    const stats = await prisma.reconciliationResult.groupBy({
      by: ['status'],
      where,
      _count: true,
    })

    return NextResponse.json({ results, total, page, limit, stats })
  } catch (err: unknown) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
