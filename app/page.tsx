'use client'
import { useEffect, useState } from 'react'
import {
  LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer, PieChart, Pie, Cell, AreaChart, Area,
} from 'recharts'

interface DashboardData {
  kpis: {
    totalGrossSalary: number
    totalNetSalary: number
    totalTax: number
    employeeCount: number
    companyCount: number
    salaryTransactions: number
    reconciliationRate: number
    matched: number
    unmatched: number
    partial: number
    duplicate: number
    mismatch: number
    exceptions: number
  }
  payrollTrend: Array<{ period: string; grossSalary: number; netSalary: number; employees: number }>
  recentImports: Array<{
    id: string; fileName: string; fileType: string; status: string
    importedRows: number; createdAt: string; company?: { name: string }
  }>
}

function fmt(n: number) {
  return new Intl.NumberFormat('de-DE', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 }).format(n)
}

export default function DashboardPage() {
  const [data, setData] = useState<DashboardData | null>(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetch('/api/dashboard').then(r => r.json()).then(setData).finally(() => setLoading(false))
  }, [])

  if (loading) return (
    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%', flexDirection: 'column', gap: '16px' }}>
      <div style={{ fontSize: '48px' }}>⏳</div>
      <div style={{ color: '#64748b' }}>Loading dashboard...</div>
    </div>
  )

  if (!data) return <div style={{ padding: '32px', color: '#dc2626' }}>Failed to load dashboard.</div>

  const { kpis, payrollTrend, recentImports } = data

  const reconcPie = [
    { name: 'Matched', value: kpis.matched, color: '#16a34a' },
    { name: 'Unmatched', value: kpis.unmatched, color: '#dc2626' },
    { name: 'Partial', value: kpis.partial, color: '#d97706' },
    { name: 'Duplicate', value: kpis.duplicate, color: '#ea580c' },
    { name: 'Mismatch', value: kpis.mismatch, color: '#7c3aed' },
  ].filter(d => d.value > 0)

  const insights = generateInsights(kpis, payrollTrend)

  return (
    <div style={{ padding: '24px', maxWidth: '1400px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700, color: '#0f172a' }}>Enterprise Payroll Dashboard</h1>
        <p style={{ color: '#64748b', marginTop: '4px' }}>Real-time reconciliation and analytics across all companies</p>
      </div>

      {/* KPI Grid */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '16px' }}>
        <KPI title="Total Gross Salary" value={fmt(kpis.totalGrossSalary)} color="#1e40af" icon="💰" />
        <KPI title="Total Net Salary" value={fmt(kpis.totalNetSalary)} color="#0891b2" icon="💳" />
        <KPI title="Total Tax" value={fmt(kpis.totalTax)} color="#7c3aed" icon="🏛️" />
        <KPI title="Reconciliation Rate" value={`${kpis.reconciliationRate}%`}
          color={kpis.reconciliationRate >= 90 ? '#16a34a' : '#dc2626'} icon="✅" />
      </div>
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: '16px', marginBottom: '24px' }}>
        <KPI title="Total Employees" value={kpis.employeeCount.toString()} color="#334155" icon="👥" />
        <KPI title="Companies" value={kpis.companyCount.toString()} color="#334155" icon="🏢" />
        <KPI title="Matched Payments" value={kpis.matched.toString()} color="#16a34a" icon="🔗" />
        <KPI title="Exceptions" value={kpis.exceptions.toString()}
          color={kpis.exceptions > 0 ? '#dc2626' : '#16a34a'} icon="⚠️" />
      </div>

      {/* Charts Row */}
      <div style={{ display: 'grid', gridTemplateColumns: '2fr 1fr', gap: '16px', marginBottom: '16px' }}>
        <div className="card" style={{ padding: '20px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>Payroll Cost Trend</h2>
          {payrollTrend.length > 0 ? (
            <ResponsiveContainer width="100%" height={260}>
              <AreaChart data={payrollTrend}>
                <defs>
                  <linearGradient id="cg" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#3b82f6" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#3b82f6" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="cn" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="5%" stopColor="#10b981" stopOpacity={0.3} />
                    <stop offset="95%" stopColor="#10b981" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                <XAxis dataKey="period" tick={{ fontSize: 11 }} />
                <YAxis tick={{ fontSize: 11 }} tickFormatter={v => `€${(v / 1000).toFixed(0)}k`} />
                <Tooltip formatter={(v) => fmt(Number(v))} />
                <Legend />
                <Area type="monotone" dataKey="grossSalary" name="Gross" stroke="#3b82f6" fill="url(#cg)" />
                <Area type="monotone" dataKey="netSalary" name="Net" stroke="#10b981" fill="url(#cn)" />
              </AreaChart>
            </ResponsiveContainer>
          ) : (
            <EmptyState msg="No payroll data. Import files to see trends." />
          )}
        </div>

        <div className="card" style={{ padding: '20px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 600, marginBottom: '16px' }}>Reconciliation Status</h2>
          {reconcPie.length > 0 ? (
            <>
              <ResponsiveContainer width="100%" height={180}>
                <PieChart>
                  <Pie data={reconcPie} cx="50%" cy="50%" innerRadius={55} outerRadius={80} dataKey="value">
                    {reconcPie.map((e, i) => <Cell key={i} fill={e.color} />)}
                  </Pie>
                  <Tooltip />
                </PieChart>
              </ResponsiveContainer>
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', marginTop: '8px' }}>
                {reconcPie.map(d => (
                  <span key={d.name} style={{ display: 'flex', alignItems: 'center', gap: '4px', fontSize: '12px', color: '#64748b' }}>
                    <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: d.color, display: 'inline-block' }} />
                    {d.name}: {d.value}
                  </span>
                ))}
              </div>
            </>
          ) : (
            <EmptyState msg="No reconciliation data yet." />
          )}
        </div>
      </div>

      {/* AI Insights */}
      <div style={{
        padding: '20px', borderRadius: '8px', marginBottom: '16px',
        background: 'linear-gradient(135deg, #1e40af 0%, #0891b2 100%)',
      }}>
        <h2 style={{ fontSize: '16px', fontWeight: 600, color: 'white', marginBottom: '12px' }}>🤖 AI-Powered Insights</h2>
        <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
          {insights.map((insight, i) => (
            <div key={i} style={{ background: 'rgba(255,255,255,0.15)', borderRadius: '6px', padding: '10px 14px', color: 'white', fontSize: '14px' }}>
              {insight}
            </div>
          ))}
        </div>
      </div>

      {/* Recent Imports */}
      <div className="card" style={{ padding: '20px' }}>
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
          <h2 style={{ fontSize: '16px', fontWeight: 600 }}>Recent File Imports</h2>
          <a href="/import" style={{ fontSize: '13px', color: '#3b82f6', textDecoration: 'none' }}>Import Files →</a>
        </div>
        {recentImports.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '32px', color: '#94a3b8', fontSize: '14px' }}>
            No files imported yet. Place CSV/XLSX files in D:\ or use the{' '}
            <a href="/import" style={{ color: '#3b82f6' }}>Import page</a>.
          </div>
        ) : (
          <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
            <thead>
              <tr>
                {['File Name', 'Company', 'Type', 'Status', 'Rows Imported', 'Date'].map(h => (
                  <th key={h} style={{ textAlign: 'left', padding: '8px 12px', color: '#64748b', fontWeight: 600, borderBottom: '2px solid #e2e8f0' }}>{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {recentImports.map(f => (
                <tr key={f.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                  <td style={{ padding: '8px 12px', fontFamily: 'monospace', fontSize: '12px', maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis' }}>{f.fileName}</td>
                  <td style={{ padding: '8px 12px' }}>{f.company?.name || '—'}</td>
                  <td style={{ padding: '8px 12px' }}><TypeTag t={f.fileType} /></td>
                  <td style={{ padding: '8px 12px' }}><StatusTag s={f.status} /></td>
                  <td style={{ padding: '8px 12px' }}>{f.importedRows}</td>
                  <td style={{ padding: '8px 12px', color: '#64748b' }}>{new Date(f.createdAt).toLocaleDateString('de-DE')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  )
}

function KPI({ title, value, color, icon }: { title: string; value: string; color: string; icon: string }) {
  return (
    <div className="card" style={{ padding: '20px' }}>
      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start' }}>
        <div>
          <div style={{ fontSize: '11px', color: '#64748b', marginBottom: '4px', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{title}</div>
          <div style={{ fontSize: '22px', fontWeight: 700, color }}>{value}</div>
        </div>
        <div style={{ fontSize: '22px' }}>{icon}</div>
      </div>
    </div>
  )
}

function TypeTag({ t }: { t: string }) {
  const bg = t === 'payroll' ? '#dbeafe' : t === 'bank' ? '#dcfce7' : '#f1f5f9'
  return <span style={{ padding: '2px 8px', borderRadius: '12px', background: bg, fontSize: '11px', fontWeight: 600 }}>{t}</span>
}

function StatusTag({ s }: { s: string }) {
  const m: Record<string, [string, string]> = {
    success: ['#dcfce7', '#166534'], failed: ['#fee2e2', '#991b1b'],
    processing: ['#dbeafe', '#1e40af'], pending: ['#f1f5f9', '#475569'],
  }
  const [bg, color] = m[s] || ['#f1f5f9', '#475569']
  return <span style={{ padding: '2px 8px', borderRadius: '12px', background: bg, color, fontSize: '11px', fontWeight: 600 }}>{s}</span>
}

function EmptyState({ msg }: { msg: string }) {
  return (
    <div style={{ height: '200px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#94a3b8', fontSize: '13px', textAlign: 'center' }}>
      {msg}
    </div>
  )
}

function generateInsights(kpis: DashboardData['kpis'], trend: DashboardData['payrollTrend']): string[] {
  const out: string[] = []
  if (kpis.unmatched > 0) out.push(`⚠️ ${kpis.unmatched} payroll record${kpis.unmatched > 1 ? 's' : ''} remain unmatched — bank transfers may be missing.`)
  if (kpis.duplicate > 0) out.push(`🚨 ${kpis.duplicate} potential duplicate payment${kpis.duplicate > 1 ? 's' : ''} detected. Immediate review required.`)
  if (kpis.reconciliationRate >= 95) out.push(`✅ Excellent reconciliation rate of ${kpis.reconciliationRate}% — all payroll payments are well aligned.`)
  else if (kpis.reconciliationRate > 0) out.push(`📉 Reconciliation rate is ${kpis.reconciliationRate}%. Run reconciliation to identify gaps.`)
  if (trend.length >= 2) {
    const last = trend[trend.length - 1], prev = trend[trend.length - 2]
    if (prev.grossSalary > 0) {
      const ch = ((last.grossSalary - prev.grossSalary) / prev.grossSalary) * 100
      if (Math.abs(ch) > 5) out.push(`📈 Payroll cost ${ch > 0 ? 'increased' : 'decreased'} by ${Math.abs(ch).toFixed(1)}% vs. previous period.`)
    }
  }
  if (kpis.mismatch > 0) out.push(`💡 ${kpis.mismatch} amount mismatch${kpis.mismatch > 1 ? 'es' : ''} found. Check for partial payments or deductions.`)
  if (out.length === 0) out.push('📊 Import payroll and bank files to generate AI-powered payroll insights automatically.')
  return out
}
