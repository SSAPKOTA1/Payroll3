import { NextRequest, NextResponse } from 'next/server'
import { prisma } from '@/lib/prisma'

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
      ...(month && { payrollMonth: parseInt(month) }),
      ...(year && { payrollYear: parseInt(year) }),
    }

    const [records, total] = await Promise.all([
      prisma.payrollRecord.findMany({
        where,
        include: {
          company: { select: { name: true, code: true } },
          reconciliations: { select: { status: true, confidence: true } },
        },
        orderBy: [{ payrollYear: 'desc' }, { payrollMonth: 'desc' }, { employeeName: 'asc' }],
        skip: (page - 1) * limit,
        take: limit,
      }),
      prisma.payrollRecord.count({ where }),
    ])

    return NextResponse.json({ records, total, page, limit })
  } catch (err: unknown) {
    return NextResponse.json({ error: String(err) }, { status: 500 })
  }
}
