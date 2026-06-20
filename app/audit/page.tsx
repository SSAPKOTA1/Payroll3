'use client'
import { useState, useEffect } from 'react'

interface AuditLog {
  id: string
  action: string
  entity: string | null
  entityId: string | null
  details: string | null
  createdAt: string
  user?: { name: string | null; email: string } | null
}

export default function AuditPage() {
  const [logs, setLogs] = useState<AuditLog[]>([])
  const [total, setTotal] = useState(0)
  const [loading, setLoading] = useState(true)
  const [page, setPage] = useState(1)

  useEffect(() => {
    setLoading(true)
    fetch(`/api/audit?page=${page}&limit=50`)
      .then(r => r.json())
      .then(d => { setLogs(d.logs || []); setTotal(d.total || 0) })
      .finally(() => setLoading(false))
  }, [page])

  return (
    <div style={{ padding: '24px', maxWidth: '1200px', margin: '0 auto' }}>
      <div style={{ marginBottom: '24px' }}>
        <h1 style={{ fontSize: '24px', fontWeight: 700 }}>Audit Trail</h1>
        <p style={{ color: '#64748b', marginTop: '4px' }}>Complete history of all system actions and changes</p>
      </div>

      <div className="card" style={{ overflow: 'hidden' }}>
        {loading ? (
          <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>Loading...</div>
        ) : logs.length === 0 ? (
          <div style={{ textAlign: 'center', padding: '48px', color: '#94a3b8' }}>No audit records yet.</div>
        ) : (
          <>
            <table style={{ width: '100%', borderCollapse: 'collapse', fontSize: '13px' }}>
              <thead style={{ background: '#f8fafc' }}>
                <tr>
                  {['Timestamp', 'Action', 'Entity', 'User', 'Details'].map(h => (
                    <th key={h} style={{ textAlign: 'left', padding: '10px 12px', color: '#64748b', fontWeight: 600, borderBottom: '2px solid #e2e8f0' }}>{h}</th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {logs.map(log => {
                  let details: Record<string, unknown> = {}
                  try { details = JSON.parse(log.details || '{}') } catch {}
                  return (
                    <tr key={log.id} style={{ borderBottom: '1px solid #f1f5f9' }}>
                      <td style={{ padding: '9px 12px', whiteSpace: 'nowrap', fontSize: '12px', color: '#64748b' }}>
                        {new Date(log.createdAt).toLocaleString('de-DE')}
                      </td>
                      <td style={{ padding: '9px 12px' }}>
                        <ActionChip action={log.action} />
                      </td>
                      <td style={{ padding: '9px 12px', fontSize: '12px' }}>
                        {log.entity && <span style={{ color: '#64748b' }}>{log.entity}</span>}
                        {log.entityId && <span style={{ color: '#94a3b8', fontSize: '11px', display: 'block' }}>{log.entityId.slice(0, 12)}...</span>}
                      </td>
                      <td style={{ padding: '9px 12px', fontSize: '12px' }}>
                        {log.user?.name || log.user?.email || <span style={{ color: '#94a3b8' }}>System</span>}
                      </td>
                      <td style={{ padding: '9px 12px', fontSize: '12px', color: '#64748b', maxWidth: '280px' }}>
                        {Object.entries(details).map(([k, v]) => (
                          <span key={k} style={{ marginRight: '12px' }}>
                            <span style={{ fontWeight: 600 }}>{k}:</span> {String(v)}
                          </span>
                        ))}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
            <div style={{ padding: '12px 16px', display: 'flex', justifyContent: 'space-between', borderTop: '1px solid #e2e8f0' }}>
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

function ActionChip({ action }: { action: string }) {
  const colors: Record<string, [string, string]> = {
    FILE_IMPORTED: ['#dbeafe', '#1e40af'],
    RECONCILIATION_RUN: ['#dcfce7', '#166534'],
    MANUAL_OVERRIDE: ['#fef3c7', '#92400e'],
    USER_LOGIN: ['#f3e8ff', '#6b21a8'],
  }
  const [bg, color] = colors[action] || ['#f1f5f9', '#475569']
  return (
    <span style={{ padding: '2px 8px', borderRadius: '12px', background: bg, color, fontSize: '11px', fontWeight: 600, whiteSpace: 'nowrap' }}>
      {action.replace(/_/g, ' ')}
    </span>
  )
}
