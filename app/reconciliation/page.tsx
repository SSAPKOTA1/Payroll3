'use client'
import { useState, useEffect } from 'react'

interface Company { id: string; name: string; code: string }
interface ReconcResult {
  id: string
  status: string
  confidence: number
  matchReason: string
  matchedFields: string
  amountVariance: number | null
  payrollRecord?: { employeeName: string; netSalary: number; employeeNumber: string } | null
  bankTransaction?: { beneficiaryName: string | null; amount: number; transactionDate: string } | null
  company?: { name: string }
}

const STATUS_COLORS: Record<string, [string, string]> = {
  matched: ['#dcfce7', '#166534'],
  unmatched: ['#fee2e2', '#991b1b'],
  partial: ['#fef3c7', '#92400e'],
  duplicate: ['#ffedd5', '#9a3412'],
  mismatch: ['#f3e8ff', '#6b21a8'],
}

export default function ReconciliationPage() {
  const [companies, setCompanies] = useState<Company[]>([])
  const [companyId, setCompanyId] = useState('')
  const [month, setMonth] = useState(new Date().getMonth() + 1)
  const [year, setYear] = useState(new Date().getFullYear())
  const [running, setRunning] = useState(false)
  const [runResult, setRunResult] = useState<{ matched: number; unmatched: number; duplicates: number } | null>(null)
  const [results, setResults] = useState<ReconcResult[]>([])
  const [stats, setStats] = useState<Record<string, number>>({})
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    fetch('/api/companies').then(r => r.json()).then(data => {
      setCompanies(Array.isArray(data) ? data : [])
      if (data[0]) setCompanyId(data[0].id)
    })
  }, [])

  const loadResults = () => {
    if (!companyId) return
    setLoading(true)
    const params = new URLSearchParams({ companyId, month: month.toString(), year: year.toString(), limit: '100' })
    fetch(`/api/reconciliation?${params}`)
      .then(r => r.json())
      .then(data => {
        setResults(data.results || [])
        const statMap: Record<string, number> = {}
        for (const s of (data.stats || [])) statMap[s.status] = s._count
        setStats(statMap)
      })
      .finally(() => setLoading(false))
  }

  const runReconciliation = async () => {
    if (!companyId) return
    setRunning(true)
    setRunResult(null)
    try {
      const res = await fetch('/api/reconciliation', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ companyId, month, year }),
      })
      const data = await res.json()
      setRunResult(data)
      loadResults()
    } finally {
      setRunning(false)
    }
  }

  const total = Object.values(stats).reduce((a, b) => a + b, 0)
  const matched = stats['matched'] || 0
  const rate = total > 0 ? Math.round((matched / total) * 100) : 0

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700 }}>Reconciliation Center</h1>
        <p style={{ color: '#64748b', marginTop: '4px' }}>Match payroll records against bank transfers with AI-powered matching</p>
      </div>

      {/* Controls */}
      <div className="card" style={{ padding: '20px', marginBottom: '20px' }}>
        <div style={{ display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
          <div>
            <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Company</label>
            <select value={companyId} onChange={e => setCompanyId(e.target.value)}
              style={{ padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '14px', minWidth: '200px' }}>
              {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Month</label>
            <select value={month} onChange={e => setMonth(parseInt(e.target.value))}
              style={{ padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '14px' }}>
              {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
                <option key={m} value={m}>{new Date(2000, m - 1).toLocaleString('en', { month: 'long' })}</option>
              ))}
            </select>
          </div>
          <div>
            <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Year</label>
            <select value={year} onChange={e => setYear(parseInt(e.target.value))}
              style={{ padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '14px' }}>
            {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
            </select>
          </div>
          <button onClick={loadResults} disabled={loading}
            style={{ padding: '9px 16px', border: '1px solid #e2e8f0', borderRadius: '6px', background: 'white', fontSize: '14px', cursor: 'pointer' }}>
            🔍 View Results
          </button>
          <button onClick={runReconciliation} disabled={running || !companyId}
            style={{ padding: '9px 20px', border: 'none', borderRadius: '6px', background: '#1e40af', color: 'white', fontSize: '14px', fontWeight: 600, cursor: running ? 'wait' : 'pointer' }}>
            {running ? '⏳ Running...' : '▶ Run Reconciliation'}
          </button>
        </div>

        {runResult && (
          <div style={{ marginTop: '12px', padding: '12px 16px', borderRadius: '6px', background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
            <span style={{ color: '#166534', fontWeight: 600 }}>✅ Reconciliation complete: </span>
            <span style={{ color: '#166534' }}>
              {runResult.matched} matched · {runResult.unmatched} unmatched · {runResult.duplicates} duplicates
            </span>
          </div>
        )}
      </div>

      {/* Summary Stats */}
      {total > 0 && (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(5, 1fr)', gap: '12px', marginBottom: '20px' }}>
          <StatCard label="Matched" value={stats['matched'] || 0} color="#16a34a" />
          <StatCard label="Unmatched" value={stats['unmatched'] || 0} color="#dc2626" />
          <StatCard label="Partial" value={stats['partial'] || 0} color="#d97706" />
          <StatCard label="Duplicate" value={stats['duplicate'] || 0} color="#ea580c" />
          <StatCard label="Rate" value={`${rate}%`} color={rate >= 90 ? '#16a34a' : '#dc2626'} />
        </div>
      )}

      {/* Results Table */}
      <div className="card" style={{ padding: '20px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>
          Reconciliation Results {results.length > 0 && `(${results.length})`}
        </h2>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '32px', color: '#94a3b8' }}>Loading...</div>
        ) : results.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px', color: '#94a3b8', fontSize: '14px' }}>
            No results. Select a company, period, and run reconciliation.
          </div>
        ) : (
          <div style={{ overflowX: 'auto' }}>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead>
                <tr>
                  {['Status', 'Employee', 'Net Salary', 'Bank Transfer', 'Amount', 'Variance', 'Confidence', 'Match Reason'].map(h => (
                    <th key={h} style={{ textAlign: 'left', padding: '8px 12px', color: '#64748b', fontWeight: 600, borderBottom: '2px solid #e2e8f0', whiteSpace: 'nowrap' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {results.map(r => {
                  const [bg, color] = STATUS_COLORS[r.status] || ['#f1f5f9', '#475569']
                  return (
                    <tr key={r.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '8px 12px' }}>
                        <span style={{ padding: '2px 8px', borderRadius: '12px', background: bg, color, fontSize: '11px', fontWeight: 600 }}>{r.status}</span>
                      </td>
                      <td style={{ padding: '8px 12px' }}>
                        {r.payrollRecord?.employeeName || <span style={{ color: '#94a3b8' }}>—</span>}
                        {r.payrollRecord?.employeeNumber && (
                          <div style={{ fontSize: '11px', color: '#94a3b8' }}>#{r.payrollRecord.employeeNumber}</div>
                        )}
                      </td>
                      <td style={{ padding: '8px 12px', fontFamily: 'monospace', fontSize: '12px' }}>
                        {r.payrollRecord ? `€${r.payrollRecord.netSalary.toFixed(2)}` : <span style={{ color: '#94a3b8' }}>—</span>}
                      </td>
                      <td style={{ padding: '8px 12px' }}>
                        {r.bankTransaction?.beneficiaryName || <span style={{ color: '#94a3b8' }}>—</span>}
                        {r.bankTransaction?.transactionDate && (
                          <div style={{ fontSize: '11px', color: '#94a3b8' }}>
                            {new Date(r.bankTransaction.transactionDate).toLocaleDateString('de-DE')}
                          </div>
                        )}
                      </td>
                      <td style={{ padding: '8px 12px', fontFamily: 'monospace', fontSize: '12px' }}>
                        {r.bankTransaction ? `€${Math.abs(r.bankTransaction.amount).toFixed(2)}` : <span style={{ color: '#94a3b8' }}>—</span>}
                      </td>
                      <td style={{ padding: '8px 12px', fontFamily: 'monospace', fontSize: '12px' }}>
                        {r.amountVariance != null ? (
                          <span style={{ color: r.amountVariance > 0.01 ? '#dc2626' : '#16a34a' }}>
                            {r.amountVariance > 0.01 ? `€${r.amountVariance.toFixed(2)}` : '✓'}
                          </span>
                        ) : '—'}
                      </td>
                      <td style={{ padding: '8px 12px' }}>
                        <ConfidenceBar value={r.confidence} />
                      </td>
                      <td style={{ padding: '8px 12px', fontSize: '12px', color: '#64748b', maxWidth: '200px' }}>
                        {r.matchReason}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  )
}

function StatCard({ label, value, color }: { label: string; value: number | string; color: string }) {
  return (
    <div className="card" style={{ padding: '16px', textAlign: 'center' }}>
      <div style={{ fontSize: '24px', fontWeight: 700, color }}>{value}</div>
      <div style={{ fontSize: '12px', color: '#64748b', marginTop: '2px' }}>{label}</div>
    </div>
  )
}

function ConfidenceBar({ value }: { value: number }) {
  const pct = Math.round(value * 100)
  const color = pct >= 80 ? '#16a34a' : pct >= 50 ? '#d97706' : '#dc2626'
  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
      <div style={{ flex: 1, height: '6px', background: '#e2e8f0', borderRadius: '3px', minWidth: '60px' }}>
        <div style={{ height: '100%', width: `${pct}%`, background: color, borderRadius: '3px' }} />
      </div>
      <span style={{ fontSize: '11px', color, minWidth: '30px' }}>{pct}%</span>
    </div>
  )
}
