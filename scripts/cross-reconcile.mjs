import { PrismaClient } from '@prisma/client'

const prisma = new PrismaClient()

function levenshtein(a, b) {
  const m = a.length, n = b.length
  const dp = Array.from({ length: m + 1 }, (_, i) => Array.from({ length: n + 1 }, (_, j) => i === 0 ? j : j === 0 ? i : 0))
  for (let i = 1; i <= m; i++) for (let j = 1; j <= n; j++) {
    dp[i][j] = a[i - 1] === b[j - 1] ? dp[i - 1][j - 1] : 1 + Math.min(dp[i - 1][j], dp[i][j - 1], dp[i - 1][j - 1])
  }
  return dp[m][n]
}

function matchNames(a, b) {
  if (!a || !b) return 0
  const na = a.toLowerCase().replace(/[^a-z\s]/g, '').trim()
  const nb = b.toLowerCase().replace(/[^a-z\s]/g, '').trim()
  if (na === nb) return 1.0
  const ta = na.split(/\s+/).sort()
  const tb = nb.split(/\s+/).sort()
  if (ta.join(' ') === tb.join(' ')) return 0.97
  if (ta.every(t => nb.includes(t)) || tb.every(t => na.includes(t))) return 0.9
  const dist = levenshtein(na, nb)
  return 1 - dist / Math.max(na.length, nb.length)
}

async function main() {
  const month = 5, year = 2026
  console.log(`Cross-company reconciliation: ${month}/${year}`)

  const payroll = await prisma.payrollRecord.findMany({
    where: { payrollMonth: month, payrollYear: year },
    include: { company: true },
  })

  const bank = await prisma.bankTransaction.findMany({
    where: { isSalaryPayment: true, amount: { lt: 0 } },
    include: { company: true },
  })

  await prisma.reconciliationResult.deleteMany({
    where: { periodMonth: month, periodYear: year, manualOverride: false }
  })

  const used = new Set()
  let matched = 0, unmatched = 0

  for (const pr of payroll) {
    let bestTx = null, bestScore = 0, bestFields = [], bestReason = ''

    for (const tx of bank) {
      let score = 0
      const fields = [], reasons = []

      const txAmt = Math.abs(tx.amount)
      const diff = Math.abs(txAmt - pr.netSalary)
      if (diff <= 0.01) { score += 0.3; fields.push('amount'); reasons.push('Exact amount') }
      else if (pr.netSalary > 0 && diff / pr.netSalary < 0.02) { score += 0.15; fields.push('amount_approx'); reasons.push(`~2% variance`) }

      if (tx.detectedEmployeeRef && pr.employeeNumber) {
        const ref = tx.detectedEmployeeRef.replace(/^0+/, '')
        const emp = pr.employeeNumber.replace(/^0+/, '')
        if (ref === emp) { score += 0.45; fields.push('employee_ref'); reasons.push(`Emp #${emp} in reference`) }
      }

      if (tx.beneficiaryName && pr.employeeName) {
        const ns = matchNames(pr.employeeName, tx.beneficiaryName)
        if (ns >= 0.7) { score += ns * 0.25; fields.push('name'); reasons.push(`Name match ${Math.round(ns*100)}%`) }
      }

      if (score > bestScore && score > 0.2) {
        bestScore = score; bestTx = tx; bestFields = [...fields]; bestReason = reasons.join('; ')
      }
    }

    if (bestTx && !used.has(bestTx.id)) {
      used.add(bestTx.id)
      const variance = Math.abs(Math.abs(bestTx.amount) - pr.netSalary)
      const status = bestScore >= 0.55 ? 'matched' : 'partial'
      const crossNote = bestTx.companyId !== pr.companyId ? ` [cross-company via ${bestTx.company.name}]` : ''

      await prisma.reconciliationResult.create({ data: {
        companyId: pr.companyId, payrollRecordId: pr.id, bankTransactionId: bestTx.id,
        status, confidence: Math.min(bestScore, 1),
        matchReason: bestReason + crossNote, matchedFields: JSON.stringify(bestFields),
        amountVariance: variance, periodMonth: month, periodYear: year,
      }})

      console.log(`  ✅ ${pr.employeeName} → ${bestTx.beneficiaryName} (${status}, ${Math.round(bestScore*100)}%)${crossNote}`)
      matched++
    } else {
      await prisma.reconciliationResult.create({ data: {
        companyId: pr.companyId, payrollRecordId: pr.id,
        status: 'unmatched', confidence: 0,
        matchReason: 'No matching bank transaction across all companies',
        matchedFields: '[]', periodMonth: month, periodYear: year,
      }})
      console.log(`  ❌ ${pr.employeeName} (net: €${pr.netSalary})`)
      unmatched++
    }
  }

  console.log(`\nResult: ${matched} matched, ${unmatched} unmatched`)
}

main().then(() => prisma.$disconnect()).catch(e => { console.error(e); process.exit(1) })
