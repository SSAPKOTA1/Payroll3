'use client'
import { useState, useEffect } from 'react'

interface Company {
  id: string
  code: string
  name: string
  description: string | null
  active: boolean
  createdAt: string
  _count: { employees: number; payrollRecords: number; bankTransactions: number }
}

export default function CompaniesPage() {
  const [companies, setCompanies] = useState<Company[]>([])
  const [loading, setLoading] = useState(true)
  const [showForm, setShowForm] = useState(false)
  const [form, setForm] = useState({ code: '', name: '', description: '' })
  const [saving, setSaving] = useState(false)

  const load = () => {
    setLoading(true)
    fetch('/api/companies').then(r => r.json())
      .then(d => setCompanies(Array.isArray(d) ? d : []))
      .finally(() => setLoading(false))
  }

  useEffect(load, [])

  const save = async () => {
    if (!form.code || !form.name) return
    setSaving(true)
    await fetch('/api/companies', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(form),
    })
    setSaving(false)
    setShowForm(false)
    setForm({ code: '', name: '', description: '' })
    load()
  }

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
        <div>
          <h1 style={{ fontSize: '24px', fontWeight: 700 }}>Companies</h1>
          <p style={{ color: '#64748b', marginTop: '4px' }}>Manage company profiles and view consolidated metrics</p>
        </div>
        <button onClick={() => setShowForm(!showForm)}
          style={{ padding: '10px 20px', border: 'none', borderRadius: '6px', background: '#1e40af', color: 'white', fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}>
          + Add Company
        </button>
      </div>

      {showForm && (
        <div className="card" style={{ padding: '20px', marginBottom: '20px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>New Company</h2>
          <div style={{ display: 'grid', gridTemplateColumns: '1fr 2fr 2fr', gap: '12px', marginBottom: '16px' }}>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Code *</label>
              <input value={form.code} onChange={e => setForm(f => ({ ...f, code: e.target.value }))}
                placeholder="13540"
                style={{ width: '100%', padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '14px', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Name *</label>
              <input value={form.name} onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
                placeholder="Goethe Hotel Münster GmbH"
                style={{ width: '100%', padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '14px', boxSizing: 'border-box' }} />
            </div>
            <div>
              <label style={{ display: 'block', fontSize: '12px', color: '#64748b', marginBottom: '4px' }}>Description</label>
              <input value={form.description} onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
                placeholder="Optional"
                style={{ width: '100%', padding: '8px 12px', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '14px', boxSizing: 'border-box' }} />
            </div>
          </div>
          <div style={{ display: 'flex', gap: '8px' }}>
            <button onClick={save} disabled={saving || !form.code || !form.name}
              style={{ padding: '8px 20px', border: 'none', borderRadius: '6px', background: '#1e40af', color: 'white', fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}>
              {saving ? 'Saving...' : 'Save Company'}
            </button>
            <button onClick={() => setShowForm(false)}
              style={{ padding: '8px 16px', border: '1px solid #e2e8f0', borderRadius: '6px', background: 'white', fontSize: '14px', cursor: 'pointer' }}>
              Cancel
            </button>
          </div>
        </div>
      )}

      {loading ? (
        <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>Loading...</div>
      ) : (
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(340px, 1fr))', gap: '16px' }}>
          {companies.length === 0 ? (
            <div className="card" style={{ padding: '32px', textAlign: 'center', color: '#94a3b8', gridColumn: '1/-1' }}>
              No companies yet. They are auto-created when you import payroll files, or add manually above.
            </div>
          ) : companies.map(c => (
            <div key={c.id} className="card" style={{ padding: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', marginBottom: '12px' }}>
                <div>
                  <div style={{ fontSize: '16px', fontWeight: 700 }}>{c.name}</div>
                  <div style={{ fontSize: '12px', color: '#94a3b8', marginTop: '2px' }}>Code: {c.code}</div>
                </div>
                <span style={{
                  padding: '2px 8px', borderRadius: '12px', fontSize: '11px', fontWeight: 600,
                  background: c.active ? '#dcfce7' : '#fee2e2',
                  color: c.active ? '#166534' : '#991b1b',
                }}>
                  {c.active ? 'active' : 'inactive'}
                </span>
              </div>
              {c.description && (
                <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '12px' }}>{c.description}</div>
              )}
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
                <Metric label="Employees" value={c._count.employees} />
                <Metric label="Payroll" value={c._count.payrollRecords} />
                <Metric label="Bank Txs" value={c._count.bankTransactions} />
              </div>
              <div style={{ display: 'flex', gap: '8px', marginTop: '12px' }}>
                <a href={`/payroll?companyId=${c.id}`} style={{ fontSize: '12px', color: '#3b82f6', textDecoration: 'none' }}>View Payroll →</a>
                <a href={`/reconciliation?companyId=${c.id}`} style={{ fontSize: '12px', color: '#3b82f6', textDecoration: 'none' }}>Reconcile →</a>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div style={{ textAlign: 'center', padding: '8px', background: '#f8fafc', borderRadius: '6px' }}>
      <div style={{ fontSize: '18px', fontWeight: 700, color: '#0f172a' }}>{value}</div>
      <div style={{ fontSize: '11px', color: '#64748b' }}>{label}</div>
    </div>
  )
}
