'use client'
import { useState, useEffect } from 'react'

interface Company { id: string; name: string }

export default function ReportsPage() {
  const [companies, setCompanies] = useState<Company[]>([])
  const [companyId, setCompanyId] = useState('')
  const [month, setMonth] = useState(new Date().getMonth() + 1)
  const [year, setYear] = useState(new Date().getFullYear())
  const [generating, setGenerating] = useState<string | null>(null)
  const [csvData, setCsvData] = useState<string | null>(null)
  const [csvName, setCsvName] = useState('')

  useEffect(() => {
    fetch('/api/companies').then(r => r.json()).then(d => {
      setCompanies(Array.isArray(d) ? d : [])
      if (d[0]) setCompanyId(d[0].id)
    })
  }, [])

  const generatePayrollReport = async () => {
    setGenerating('payroll')
    try {
      const params = new URLSearchParams({ companyId, month: month.toString(), year: year.toString(), limit: '1000' })
      const res = await fetch(`/api/payroll?${params}`)
      const data = await res.json()
      const records = data.records || []

      const MONTHS = ['', 'Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
      const headers = ['Employee #', 'Name', 'Department', 'Period', 'Gross Salary', 'Net Salary', 'Tax', 'IBAN', 'Reconciliation Status']
      const rows = records.map((r: any) => [
        r.employeeNumber, r.employeeName, r.department || '',
        `${MONTHS[r.payrollMonth]} ${r.payrollYear}`,
        r.grossSalary.toFixed(2), r.netSalary.toFixed(2), r.tax.toFixed(2),
        r.iban || '', r.reconciliations?.[0]?.status || 'pending',
      ])

      const csv = [headers, ...rows].map(r => r.join(',')).join('\n')
      setCsvData(csv)
      setCsvName(`payroll_report_${year}_${String(month).padStart(2, '0')}.csv`)
    } finally {
      setGenerating(null)
    }
  }

  const generateReconciliationReport = async () => {
    setGenerating('reconciliation')
    try {
      const params = new URLSearchParams({ companyId, month: month.toString(), year: year.toString(), limit: '1000' })
      const res = await fetch(`/api/reconciliation?${params}`)
      const data = await res.json()
      const results = data.results || []

      const headers = ['Status', 'Employee', 'Employee #', 'Net Salary', 'Bank Beneficiary', 'Bank Amount', 'Variance', 'Confidence', 'Match Reason']
      const rows = results.map((r: any) => [
        r.status,
        r.payrollRecord?.employeeName || '',
        r.payrollRecord?.employeeNumber || '',
        r.payrollRecord?.netSalary?.toFixed(2) || '',
        r.bankTransaction?.beneficiaryName || '',
        r.bankTransaction ? Math.abs(r.bankTransaction.amount).toFixed(2) : '',
        r.amountVariance?.toFixed(2) || '',
        (r.confidence * 100).toFixed(0) + '%',
        `"${(r.matchReason || '').replace(/"/g, '""')}"`,
      ])

      const csv = [headers, ...rows].map(r => r.join(',')).join('\n')
      setCsvData(csv)
      setCsvName(`reconciliation_report_${year}_${String(month).padStart(2, '0')}.csv`)
    } finally {
      setGenerating(null)
    }
  }

  const downloadCsv = () => {
    if (!csvData) return
    const blob = new Blob([csvData], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url; a.download = csvName; a.click()
    URL.revokeObjectURL(url)
  }

  const MONTHS = ['', 'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']

  return (
    <div style={{ padding: '24px', maxWidth: '1000px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700 }}>Reports</h1>
        <p style={{ color: '#64748b', marginTop: '4px' }}>Generate and export payroll and reconciliation reports</p>
      </div>

      {/* Period Selector */}
      <div className="card" style={{ padding: '20px', marginBottom: '20px' }}>
        <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '14px' }}>Report Parameters</h2>
        <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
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
                <option key={m} value={m}>{MONTHS[m]}</option>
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
        </div>
      </div>

      {/* Report Types */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(2, 1fr)', gap: '16px', marginBottom: '20px' }}>
        <ReportCard
          title="Payroll Register"
          description="Complete payroll register showing all employees, salaries, taxes, and reconciliation status for the selected period."
          icon="💰"
          generating={generating === 'payroll'}
          onGenerate={generatePayrollReport}
        />
        <ReportCard
          title="Reconciliation Report"
          description="Detailed matching results showing which payroll records matched bank transfers, with confidence scores and variance analysis."
          icon="🔄"
          generating={generating === 'reconciliation'}
          onGenerate={generateReconciliationReport}
        />
        <ReportCard
          title="Missing Payments Report"
          description="List of employees whose salary was in the payroll but not found in bank transfers. Requires reconciliation to be run first."
          icon="⚠️"
          generating={generating === 'missing'}
          onGenerate={() => alert('Run reconciliation first, then use the Reconciliation page and filter by "unmatched".')}
        />
        <ReportCard
          title="Audit Report"
          description="Full audit trail of all system actions, file imports, reconciliations, and manual overrides."
          icon="📜"
          generating={false}
          onGenerate={() => window.open('/audit', '_blank')}
        />
      </div>

      {/* Download Area */}
      {csvData && (
        <div className="card" style={{ padding: '20px', background: '#f0fdf4', border: '1px solid #bbf7d0' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div>
              <div style={{ fontWeight: 600, color: '#166534' }}>✅ Report Ready</div>
              <div style={{ fontSize: '13px', color: '#166534', marginTop: '2px' }}>{csvName}</div>
            </div>
            <button onClick={downloadCsv}
              style={{ padding: '10px 20px', border: 'none', borderRadius: '6px', background: '#16a34a', color: 'white', fontSize: '14px', fontWeight: 600, cursor: 'pointer' }}>
              ⬇ Download CSV
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function ReportCard({ title, description, icon, generating, onGenerate }: {
  title: string; description: string; icon: string; generating: boolean; onGenerate: () => void
}) {
  return (
    <div className="card" style={{ padding: '20px' }}>
      <div style={{ fontSize: '32px', marginBottom: '10px' }}>{icon}</div>
      <div style={{ fontWeight: 600, fontSize: '16px', marginBottom: '6px' }}>{title}</div>
      <div style={{ fontSize: '13px', color: '#64748b', marginBottom: '16px', lineHeight: 1.5 }}>{description}</div>
      <button onClick={onGenerate} disabled={generating}
        style={{
          padding: '8px 16px', border: 'none', borderRadius: '6px',
          background: generating ? '#94a3b8' : '#1e40af', color: 'white',
          fontSize: '13px', fontWeight: 600, cursor: generating ? 'wait' : 'pointer',
          width: '100%',
        }}>
        {generating ? '⏳ Generating...' : '📊 Generate Report'}
      </button>
    </div>
  )
}
