import { NextRequest, NextResponse } from 'next/server'
import { ingestFile } from '@/lib/services/ingest-service'
import { prisma } from '@/lib/prisma'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const { filePath, companyId } = body

    if (!filePath) {
      return NextResponse.json({ error: 'filePath required' }, { status: 400 })
    }

    const result = await ingestFile(filePath, companyId)
    return NextResponse.json(result)
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}

export async function GET() {
  try {
    const files = await prisma.importedFile.findMany({
      orderBy: { createdAt: 'desc' },
      take: 100,
      include: { company: { select: { name: true } } },
    })
    return NextResponse.json(files)
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : String(err)
    return NextResponse.json({ error: msg }, { status: 500 })
  }
}
