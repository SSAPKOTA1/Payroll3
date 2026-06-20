'use client'
import { useState, useEffect } from 'react'

interface Employee {
  id: string
  employeeNumber: string
  firstName: string
  lastName: string
  fullName: string
  department: string | null
  iban: string | null
  active: boolean
  company?: { name: string; code: string }
  _count?: { payrollRecords: number }
}

export default function EmployeesPage() {
  const [employees, setEmployees] = useState<Employee[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [search, setSearch] = useState('')
  const [companyId, setCompanyId] = useState('')
  const [companies, setCompanies] = useState<Array<{ id: string; name: string }>>([])
  const [page, setPage] = useState(1)

  useEffect(() => {
    fetch('/api/companies').then(r => r.json()).then(d => setCompanies(Array.isArray(d) ? d : []))
  }, [])

  useEffect(() => {
    setLoading(true)
    const params = new URLSearchParams({ page: page.toString(), limit: '50' })
    if (companyId) params.set('companyId', companyId)
    if (search) params.set('search', search)

    fetch(`/api/employees?${params}`)
      .then(r => r.json())
      .then(d => { setEmployees(d.employees || []); setTotal(d.total || 0) })
      .finally(() => setLoading(false))
  }, [page, companyId, search])

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700 }}>Employees</h1>
        <p style={{ color: '#64748b', marginTop: '4px' }}>Employee directory across all companies</p>
      </div>

      <div className="card" style={{ padding: '16px 20px', marginBottom: '20px', display: 'flex', gap: '12px', alignItems: 'flex-end', flexWrap: 'wrap' }}>
        <div style={{ flex: 1, minWidth: '200px' }}>
          <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Search</label>
          <input type="text" value={search} onChange={e => { setSearch(e.target.value); setPage(1) }}
            placeholder="Name or employee number..."
            style={{ width: '100%', padding: '7px 12px', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '13px', boxSizing: 'border-box' }} />
        </div>
        <div>
          <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Company</label>
          <select value={companyId} onChange={e => { setCompanyId(e.target.value); setPage(1) }}
            style={{ padding: '7px 12px', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '13px', minWidth: '180px' }}>
            <option value="">All Companies</option>
            {companies.map(c => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </div>
        <div style={{ fontSize: '14px', color: '#64748b' }}>{total} employees</div>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>Loading...</div>
        ) : employees.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>
            No employees found. Import payroll files to populate.
          </div>
        ) : (
          <>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead style={{ background: '#f8fafc' }}>
                <tr>
                  {['#', 'Name', 'Company', 'Department', 'IBAN', 'Payroll Records', 'Status'].map(h => (
                    <th key={h} style={{ textAlign: 'left', padding: '10px 12px', color: '#64748b', fontWeight: 600, borderBottom: '2px solid #e2e8f0' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {employees.map(emp => (
                  <tr key={emp.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                    <td style={{ padding: '9px 12px', color: '#94a3b8', fontFamily: 'monospace', fontSize: '12px' }}>{emp.employeeNumber}</td>
                    <td style={{ padding: '9px 12px', fontWeight: 500 }}>
                      {emp.fullName}
                      {emp.firstName && emp.lastName && emp.fullName !== `${emp.lastName}, ${emp.firstName}` && (
                        <div style={{ fontSize: '11px', color: '#94a3b8' }}>{emp.firstName} {emp.lastName}</div>
                      )}
                    </td>
                    <td style={{ padding: '9px 12px' }}>
                      <span style={{ fontSize: '12px' }}>{emp.company?.name}</span>
                      <span style={{ fontSize: '10px', color: '#94a3b8', marginLeft: '4px' }}>({emp.company?.code})</span>
                    </td>
                    <td style={{ padding: '9px 12px', color: '#64748b' }}>{emp.department || '—'}</td>
                    <td style={{ padding: '9px 12px', fontFamily: 'monospace', fontSize: '11px', color: '#64748b' }}>
                      {emp.iban ? emp.iban.slice(0, 14) + '...' : '—'}
                    </td>
                    <td style={{ padding: '9px 12px', textAlign: 'center' }}>
                      <span style={{ fontFamily: 'monospace', fontSize: '13px', fontWeight: 600 }}>
                        {emp._count?.payrollRecords || 0}
                      </span>
                    </td>
                    <td style={{ padding: '9px 12px' }}>
                      <span style={{
                        padding: '2px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
                        background: emp.active ? '#dcfce7' : '#fee2e2',
                        color: emp.active ? '#166534' : '#991b1b',
                      }}>
                        {emp.active ? 'active' : 'inactive'}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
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
