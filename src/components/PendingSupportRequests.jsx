import React, { useState } from 'react';
import { CheckCircle2 } from 'lucide-react';
import { api } from '../api';
import { formatInterviewDate, formatInterviewTime } from '../time';
import { refreshWorkspace, useRefreshEffect } from '../hooks/useWorkspaceRefresh';

export default function PendingSupportRequests() {
  const [items, setItems] = useState([]);
  const [busyId, setBusyId] = useState('');
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useRefreshEffect(() => {
    api('/interviews/pending-support-requests')
      .then((list) => setItems(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  async function respond(item, decision) {
    setBusyId(item._id);
    setError('');
    setNotice('');
    try {
      await api(`/interviews/${item._id}/support-request`, {
        method: 'PATCH',
        body: JSON.stringify({ decision }),
      });
      setItems((prev) => prev.filter((row) => row._id !== item._id));
      setNotice(
        decision === 'Accepted'
          ? `${item.requestedStaff?.name || 'Staff'} assigned to ${item.candidateName}.`
          : `Support request for ${item.candidateName} declined.`,
      );
      refreshWorkspace();
    } catch (e) {
      setError(e.message);
    } finally {
      setBusyId('');
    }
  }

  if (!items.length && !notice && !error) return null;

  return (
    <section
      style={{
        display: 'grid',
        gap: 10,
        padding: '14px 16px',
        marginBottom: 16,
        borderRadius: 16,
        background: 'rgba(245, 158, 11, 0.09)',
        border: '1px solid rgba(245, 158, 11, 0.32)',
      }}
      aria-label="Pending support requests"
    >
      {error && <div className="alert" role="alert">{error}</div>}
      {notice && (
        <div className="success-alert" role="status">
          <CheckCircle2 size={16} />
          {notice}
        </div>
      )}
      {items.length > 0 && (
        <>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
            <strong style={{ fontSize: 13.5, color: '#92400e' }}>
              Pending support requests ({items.length})
            </strong>
            <small style={{ fontSize: 12, color: '#b45309' }}>
              Accept to assign staff immediately or decline
            </small>
          </div>
          {items.map((item) => (
            <div
              key={item._id}
              style={{
                display: 'flex',
                flexWrap: 'wrap',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 12,
                padding: '11px 14px',
                borderRadius: 12,
                background: 'var(--card, #fff)',
                border: '1px solid rgba(245, 158, 11, 0.25)',
              }}
            >
              <div style={{ minWidth: 0, flex: '1 1 240px' }}>
                <strong style={{ display: 'block', fontSize: 13.5 }}>
                  {item.candidateName}{' '}
                  <span style={{ fontWeight: 500, color: 'var(--muted)' }}>requested</span>{' '}
                  <span style={{ color: '#EA580C' }}>{item.requestedStaff?.name || 'Staff'}</span>
                </strong>
                <small style={{ color: 'var(--muted)', fontSize: 12 }}>
                  {formatInterviewDate(item.interviewDate)} · {formatInterviewTime(item.interviewTime)} · {item.companyName} · {item.technology}
                </small>
              </div>
              <div style={{ display: 'flex', gap: 8, flexShrink: 0 }}>
                <button
                  type="button"
                  className="secondary"
                  style={{ padding: '7px 14px', fontSize: 12.5 }}
                  disabled={busyId === item._id}
                  onClick={() => respond(item, 'Declined')}
                >
                  Decline
                </button>
                <button
                  type="button"
                  className="primary"
                  style={{ padding: '7px 14px', fontSize: 12.5 }}
                  disabled={busyId === item._id}
                  onClick={() => respond(item, 'Accepted')}
                >
                  {busyId === item._id ? 'Saving…' : 'Accept & assign'}
                </button>
              </div>
            </div>
          ))}
        </>
      )}
    </section>
  );
}
