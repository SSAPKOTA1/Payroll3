'use client'
import { useState, useEffect } from 'react'

interface PayrollRecord {
  id: string
  employeeNumber: string
  employeeName: string
  department: string | null
  payrollMonth: number
  payrollYear: number
  grossSalary: number
  netSalary: number
  tax: number
  iban: string | null
  company?: { name: string; code: string }
  reconciliations?: Array<{ status: string; confidence: number }>
}

const MONTHS = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

export default function PayrollPage() {
  const [records, setRecords] = useState<PayrollRecord[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)
  const [companyId, setCompanyId] = useState('')
  const [month, setMonth] = useState('')
  const [year, setYear] = useState('')
  const [companies, setCompanies] = useState<Array<{ id: string; name: string }>>([])

  useEffect(() => {
    fetch('/api/companies').then(r => r.json()).then(d => setCompanies(Array.isArray(d) ? d : []))
  }, [])

  useEffect(() => {
    setLoading(true)
    const params = new URLSearchParams({ page: page.toString(), limit: '50' })
    if (companyId) params.set('companyId', companyId)
    if (month) params.set('month', month)
    if (year) params.set('year', year)

    fetch(`/api/payroll?${params}`)
      .then(r => r.json())
      .then(d => { setRecords(d.records || []); setTotal(d.total || 0) })
      .finally(() => setLoading(false))
  }, [page, companyId, month, year])

  const fmt = (n: number) => `€${n.toFixed(2)}`

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700 }}>Payroll Records</h1>
        <p style={{ color: '#64748b', marginTop: '4px' }}>All imported payroll data across companies and periods</p>
      </div>

      {/* Filters */}
      <div className="card" style={{ padding: '16px 20px', marginBottom: '20px', display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div>
          <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Company</label>
          <select value={companyId} onChange={e => { setCompanyId(e.target.value); setPage(1) }}
            style={{ padding: '7px 12px', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '13px', minWidth: '180px' }}>
            <option value="">All Companies</option>
            {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Month</label>
          <select value={month} onChange={e => { setMonth(e.target.value); setPage(1) }}
            style={{ padding: '7px 12px', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '13px' }}>
            <option value="">All</option>
            {Array.from({ length: 12 }, (_, i) => i + 1).map(m => (
              <option key={m} value={m}>{MONTHS[m]}</option>
            ))}
          </select>
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Year</label>
          <select value={year} onChange={e => { setYear(e.target.value); setPage(1) }}
            style={{ padding: '7px 12px', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '13px' }}>
            <option value="">All</option>
            {[2024, 2025, 2026, 2027].map(y => <option key={y} value={y}>{y}</option>)}
          </select>
        </div>
        <div style={{ marginLeft: 'auto', fontSize: '14px', color: '#64748b' }}>
          {total} records
        </div>
      </div>

      <div className="card" style={{ padding: '0', overflow: 'hidden' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>Loading...</div>
        ) : records.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
            No payroll records. <a href="/import" style={{ color: '#3b82f6' }}>Import files</a> to get started.
          </div>
        ) : (
          <>
            <div style={{ overflowX: 'auto' }}>
              <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
                <thead style={{ background: '#f8fafc' }}>
                  <tr>
                    {['#', 'Employee', 'Company', 'Period', 'Gross', 'Net', 'Tax', 'IBAN', 'Status'].map(h => (
                      <th key={h} style={{ textAlign: 'left', padding: '10px 12px', color: '#64748b', fontWeight: 600, borderBottom: '2px solid #e2e8f0', whiteSpace: 'nowrap' }}>{h}</th>
                    ))}
                  </tr>
                </thead>
                <tbody>
                  {records.map(r => {
                    const reconcStatus = r.reconciliations?.[0]?.status
                    return (
                      <tr key={r.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                        <td style={{ padding: '9px 12px', color: '#94a3b8', fontFamily: 'monospace', fontSize: '12px' }}>{r.employeeNumber}</td>
                        <td style={{ padding: '9px 12px', fontWeight: 500 }}>
                          {r.employeeName}
                          {r.department && <div style={{ fontSize: '11px', color: '#94a3b8' }}>{r.department}</div>}
                        </td>
                        <td style={{ padding: '9px 12px', fontSize: '12px' }}>{r.company?.name}</td>
                        <td style={{ padding: '9px 12px', whiteSpace: 'nowrap', fontFamily: 'monospace', fontSize: '12px' }}>
                          {MONTHS[r.payrollMonth]} {r.payrollYear}
                        </td>
                        <td style={{ padding: '9px 12px', fontFamily: 'monospace', fontSize: '12px', fontWeight: 600 }}>{fmt(r.grossSalary)}</td>
                        <td style={{ padding: '9px 12px', fontFamily: 'monospace', fontSize: '12px', color: '#16a34a', fontWeight: 600 }}>{fmt(r.netSalary)}</td>
                        <td style={{ padding: '9px 12px', fontFamily: 'monospace', fontSize: '12px' }}>{fmt(r.tax)}</td>
                        <td style={{ padding: '9px 12px', fontFamily: 'monospace', fontSize: '11px', color: '#64748b' }}>
                          {r.iban ? r.iban.slice(0, 10) + '...' : '—'}
                        </td>
                        <td style={{ padding: '9px 12px' }}>
                          {reconcStatus ? <StatusChip s={reconcStatus} /> : <span style={{ color: '#94a3b8', fontSize: '12px' }}>pending</span>}
                        </td>
                      </tr>
                    )
                  })}
                </tbody>
              </table>
            </div>
            <div style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderTop: '1px solid #e2e8f0' }}>
              <button onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1}
                style={{ padding: '6px 14px', border: '1px solid #e2e8f0', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', background: page === 1 ? '#f8fafc' : 'white' }}>
                ← Prev
              </button>
              <span style={{ fontSize: '13px', color: '#64748b' }}>Page {page} · {total} total</span>
              <button onClick={() => setPage(p => p + 1)} disabled={page * 50 >= total}
                style={{ padding: '6px 14px', border: '1px solid #e2e8f0', borderRadius: '6px', cursor: 'pointer', fontSize: '13px', background: page * 50 >= total ? '#f8fafc' : 'white' }}>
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
    mismatch: ['#f3e8ff', '#6b21a8'],
  }
  const [bg, color] = m[s] || ['#f1f5f9', '#475569']
  return <span style={{ padding: '2px 8px', borderRadius: '12px', background: bg, color, fontSize: '11px', fontWeight: 600 }}>{s}</span>
}
