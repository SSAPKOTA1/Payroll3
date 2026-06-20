'use client'
import { useState, useEffect } from 'react'

interface BankTx {
  id: string
  transactionDate: string
  amount: number
  currency: string
  beneficiaryName: string | null
  iban: string | null
  reference: string | null
  bookingText: string | null
  isSalaryPayment: boolean
  detectedPeriodMonth: number | null
  detectedPeriodYear: number | null
  detectedEmployeeRef: string | null
  company?: { name: string }
  reconciliations?: Array<{ status: string }>
}

const MONTHS = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export default function BankPage() {
  const [txs, setTxs] = useState<BankTx[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [salaryOnly, setSalaryOnly] = useState(false)
  const [companyId, setCompanyId] = useState('')
  const [companies, setCompanies] = useState<Array<{ id: string; name: string }>>([])

  useEffect(() => {
    fetch('/api/companies').then(r => r.json()).then(d => setCompanies(Array.isArray(d) ? d : []))
  }, [])

  useEffect(() => {
    setLoading(true)
    const params = new URLSearchParams({ page: page.toString(), limit: '50' })
    if (companyId) params.set('companyId', companyId)
    if (salaryOnly) params.set('salaryOnly', 'true')

    fetch(`/api/bank?${params}`)
      .then(r => r.json())
      .then(d => { setTxs(d.transactions || []); setTotal(d.total || 0) })
      .finally(() => setLoading(false))
  }, [page, salaryOnly, companyId])

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700 }}>Bank Transactions</h1>
        <p style={{ color: '#64748b', marginTop: '4px' }}>All imported bank transactions with salary payment detection</p>
      </div>

      <div className="card" style={{ padding: '16px 20px', marginBottom: '20px', display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap' }}>
        <div>
          <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Company</label>
          <select value={companyId} onChange={e => { setCompanyId(e.target.value); setPage(1) }}
            style={{ padding: '7px 12px', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '13px', minWidth: '180px' }}>
            <option value="">All Companies</option>
            {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', userSelect: 'none', fontSize: '14px', marginTop: '18px' }}>
          <input type="checkbox" checked={salaryOnly} onChange={e => { setSalaryOnly(e.target.checked); setPage(1) }}
            style={{ width: '16px', height: '16px' }} />
          Salary payments only
        </label>
        <div style={{ marginLeft: 'auto', fontSize: '14px', color: '#64748b', marginTop: '18px' }}>
          {total} transactions
        </div>
      </div>

      <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>Loading...</div>
        ) : txs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
            No bank transactions. <a href="/import" style={{ color: '#3b82f6' }}>Import bank files</a>.
          </div>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead style={{ background: '#f8fafc' }}>
                  <tr>
                    {['Date', 'Beneficiary', 'IBAN', 'Amount', 'Reference', 'Salary?', 'Period', 'Recon Status'].map(h => (
                      <th key={h} style={{ textAlign: 'left', padding: '10px 12px', color: '#64748b', fontWeight: 600, borderBottom: '2px solid #e2e8f0', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {txs.map(tx => {
                    const isOut = tx.amount < 0
                    const reconStatus = tx.reconciliations?.[0]?.status
                    return (
                      <tr key={tx.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '9px 12px', whiteSpace: 'nowrap', fontSize: '12px' }}>
                          {new Date(tx.transactionDate).toLocaleDateString('de-DE')}
                        </td>
                        <td style={{ padding: '9px 12px', fontWeight: 500 }}>
                          {tx.beneficiaryName || <span style={{ color: '#94a3b8' }}>—</span>}
                        </td>
                        <td style={{ padding: '9px 12px', fontFamily: 'monospace', fontSize: '11px', color: '#64748b' }}>
                          {tx.iban ? tx.iban.slice(0, 12) + '...' : '—'}
                        </td>
                        <td style={{ padding: '9px 12px', fontFamily: 'monospace', fontWeight: 600, color: isOut ? '#dc2626' : '#16a34a' }}>
                          {isOut ? '-' : '+'}€{Math.abs(tx.amount).toFixed(2)}
                        </td>
                        <td style={{ padding: '9px 12px', fontSize: '12px', color: '#64748b', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}
                          title={tx.reference || ''}>
                          {tx.reference || '—'}
                        </td>
                        <td style={{ padding: '9px 12px' }}>
                          {tx.isSalaryPayment ? (
                            <span style={{ fontSize: '16px' }}>✅</span>
                          ) : (
                            <span style={{ fontSize: '16px' }}>—</span>
                          )}
                        </td>
                        <td style={{ padding: '9px 12px', fontSize: '12px', fontFamily: 'monospace' }}>
                          {tx.detectedPeriodMonth && tx.detectedPeriodYear
                            ? `${MONTHS[tx.detectedPeriodMonth]} ${tx.detectedPeriodYear}`
                            : '—'}
                          {tx.detectedEmployeeRef && (
                            <div style={{ color: '#94a3b8', fontSize: '11px' }}>Emp #{tx.detectedEmployeeRef}</div>
                          )}
                        </td>
                        <td style={{ padding: '9px 12px' }}>
                          {reconStatus ? <StatusChip s={reconStatus} /> : <span style={{ color: '#94a3b8', fontSize: '12px' }}>—</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #e2e8f0' }}>
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                style={{ padding: '6px 14px', border: '1px solid #e2e8f0', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }}>
                ← Prev
              </button>
              <span style={{ fontSize: '13px', color: '#64748b' }}>Page {page} · {total} total</span>
              <button onClick={() => setPage(p => p + 1)} disabled={page * 50 >= total}
                style={{ padding: '6px 14px', border: '1px solid #e2e8f0', borderRadius: '6px', cursor: 'pointer', fontSize: '13px' }}>
                Next →
              </button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}

function StatusChip({ s }: { s: string }) {
  const m: Record<string, [string, string]> = {
    matched: ['#dcfce7', '#166534'], unmatched: ['#fee2e2', '#991b1b'],
    partial: ['#fef3c7', '#92400e'], duplicate: ['#ffedd5', '#9a3412'],
  }
  const [bg, color] = m[s] || ['#f1f5f9', '#475569']
  return <span style={{ padding: '2px 8px', borderRadius: '12px', background: bg, color, fontSize: '11px', fontWeight: 600 }}>{s}</span>
}
