import { ingestFile } from '../lib/services/ingest-service'
import { prisma } from '../lib/prisma'
import path from 'path'

const UPLOADS_DIR = '/root/.claude/uploads/b5143043-ccce-50d7-90ac-2cfb13e8d038'

const FILES = [
  { path: path.join(UPLOADS_DIR, '84939d2a-lojo_202605_0001595_13540_00000.csv'), company: '13540' },
  { path: path.join(UPLOADS_DIR, '50e7872b-lojo_202605_0001595_15850_00000.csv'), company: '15850' },
  { path: path.join(UPLOADS_DIR, 'abbb7d58-20260617159046358umsatz.CSV'), company: 'TIHA' },
  { path: path.join(UPLOADS_DIR, 'b721ab84-20260617159056233umsatz.CSV'), company: 'TIMS' },
]

async function main() {
  console.log('Importing sample files...')

  for (const f of FILES) {
    const company = await prisma.company.findFirst({ where: { code: f.company } })
    if (!company) { console.error(`Company ${f.company} not found`); continue }

    console.log(`\nImporting: ${path.basename(f.path)}`)
    const result = await ingestFile(f.path, company.id)
    console.log(`  → ${result.success ? '✅' : '❌'} ${result.message}`)
  }

  console.log('\nNow running reconciliation for May 2026...')

  // Run reconciliation for each company for May 2026
  const { runReconciliation } = await import('../lib/engines/reconciliation-engine')

  const companies = await prisma.company.findMany()
  for (const co of companies) {
    try {
      const res = await runReconciliation(co.id, 5, 2026)
      console.log(`  ${co.name}: matched=${res.matched} unmatched=${res.unmatched} duplicates=${res.duplicates}`)
    } catch (e) {
      console.log(`  ${co.name}: ${e}`)
    }
  }
}

main().then(() => prisma.$disconnect()).catch(e => { console.error(e); process.exit(1) })
