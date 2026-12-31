import React, { useEffect, useMemo, useState } from 'react';
import Pagination from '../components/Pagination';
import usePagedData from '../hooks/usePagedData';
import {
  Download,
  Upload,
  Plus,
  PenLine,
  Trash2,
  Search,
  X,
  Clock3,
  History,
  ShieldCheck,
  User,
  Globe,
} from 'lucide-react';
import './audit.css';

const ACTION_META = {
  CREATE: { icon: Plus, verb: 'created', cls: 'create' },
  UPDATE: { icon: PenLine, verb: 'updated', cls: 'update' },
  EXPORT: { icon: Download, verb: 'exported', cls: 'export' },
  IMPORT: { icon: Upload, verb: 'imported', cls: 'import' },
  DELETE: { icon: Trash2, verb: 'deleted', cls: 'delete' },
};

const FILTER_OPTIONS = [
  ['ALL', 'All'],
  ['CREATE', 'Create'],
  ['UPDATE', 'Update'],
  ['EXPORT', 'Export'],
  ['IMPORT', 'Import'],
  ['DELETE', 'Delete'],
];

function describeLog(log) {
  const details = log.details || {};
  const action = log.action || 'UPDATE';
  const resource = log.resource || 'interviews';

  if (resource === 'placement') {
    const name = details.candidateName || details.candidate || 'Candidate';
    return details.placed
      ? `${name} was verified and marked as placed.`
      : `${name} was unmarked as placed.`;
  }
  if (resource === 'security') {
    if (details.event === 'PASSWORD_CHANGED') return 'Changed account password.';
    if (details.event === 'PASSWORD_RESET') return 'Reset password using OTP verification.';
    return `Security event: ${details.event || 'Account updated'}.`;
  }
  if (action === 'EXPORT') {
    const count = details.rowCount ?? 0;
    const filters = Object.entries(details.filters || {})
      .filter(([, v]) => v)
      .map(([k, v]) => `${k}: ${v}`)
      .join(' · ');
    return `Exported ${count} rows${filters ? ` (${filters})` : ' (All records)'}.`;
  }
  if (action === 'IMPORT') {
    const count = details.rowCount ?? 0;
    const file = details.file ? ` from ${details.file}` : '';
    return `Imported ${count} rows${file}${details.errorCount ? ` · ${details.errorCount} skipped` : ''}.`;
  }
  const candidate = details.candidate || details.candidateName;
  const parts = [];
  if (candidate) parts.push(`Candidate: ${candidate}`);
  if (details.status) parts.push(`Status: ${details.status}`);
  if (Array.isArray(details.fields) && details.fields.length) {
    parts.push(`Fields: ${details.fields.join(', ')}`);
  }
  return parts.length ? parts.join(' · ') : `Updated ${resource} record.`;
}

function resourceLabel(log) {
  const resource = log.resource || 'interviews';
  if (resource === 'placement') return 'placement status';
  if (resource === 'security') return 'account security';
  if (resource === 'sheet-response') return 'Google Sheet response';
  return 'interview data';
}

export default function Audit() {
  const [actionFilter, setActionFilter] = useState('ALL');
  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const timer = window.setTimeout(() => setDebouncedQuery(query.trim()), 250);
    return () => window.clearTimeout(timer);
  }, [query]);

  const auditPath =
    actionFilter !== 'ALL'
      ? `/admin/audit?action=${encodeURIComponent(actionFilter)}`
      : '/admin/audit';

  const paging = usePagedData(auditPath, debouncedQuery);
  const logs = paging.result.items || [];

  const counts = useMemo(() => {
    const c = { total: paging.result.total || 0, update: 0, transfer: 0, del: 0 };
    logs.forEach((l) => {
      if (l.action === 'UPDATE') c.update += 1;
      if (l.action === 'EXPORT' || l.action === 'IMPORT') c.transfer += 1;
      if (l.action === 'DELETE') c.del += 1;
    });
    return c;
  }, [logs, paging.result.total]);

  const visible = logs;

  return (
    <div className="audit-page">
      <header className="audit-head">
        <div>
          <span className="eyebrow">TRANSPARENCY</span>
          <h1>Activity log</h1>
          <p>Audit trail of exports, imports, placements, security events, and interview changes.</p>
        </div>
        <div className="audit-total-pill">
          <History size={15} />
          {counts.total} total events
        </div>
      </header>

      <section className="audit-stats">
        <article className="audit-stat">
          <div><span>Total events</span><strong>{counts.total}</strong></div>
          <i className="all"><History size={19} /></i>
        </article>
        <article className="audit-stat">
          <div><span>Updates (page)</span><strong>{counts.update}</strong></div>
          <i className="update"><PenLine size={19} /></i>
        </article>
        <article className="audit-stat">
          <div><span>Exports / Imports</span><strong>{counts.transfer}</strong></div>
          <i className="export"><Download size={19} /></i>
        </article>
        <article className="audit-stat">
          <div><span>Deletions (page)</span><strong>{counts.del}</strong></div>
          <i className="delete"><Trash2 size={19} /></i>
        </article>
      </section>

      {paging.error && <div className="alert" role="alert">{paging.error}</div>}

      <section className="audit-panel">
        <div className="audit-toolbar">
          <div className="audit-pills" role="group" aria-label="Filter by action">
            {FILTER_OPTIONS.map(([key, label]) => (
              <button
                key={key}
                type="button"
                className={actionFilter === key ? 'audit-pill active' : 'audit-pill'}
                onClick={() => setActionFilter(key)}
              >
                {label}
              </button>
            ))}
          </div>
          <label className="audit-search" aria-label="Search activity logs">
            <Search size={16} />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search user, candidate, email, IP…"
            />
            {query && (
              <button
                type="button"
                className="audit-search-clear"
                aria-label="Clear search"
                onClick={() => setQuery('')}
              >
                <X size={12} />
              </button>
            )}
          </label>
        </div>

        <div className="audit-list">
          {paging.loading ? (
            <div className="empty">Loading activity…</div>
          ) : visible.length ? (
            visible.map((l) => {
              const meta = ACTION_META[l.action] || {
                icon: ShieldCheck,
                verb: String(l.action || 'updated').toLowerCase(),
                cls: 'update',
              };
              const Icon = meta.icon;
              return (
                <article className="audit-row" key={l._id}>
                  <span className={`audit-icon ${meta.cls}`}>
                    <Icon size={18} />
                  </span>
                  <div className="audit-body">
                    <div className="audit-headline">
                      <strong>{l.user?.name || 'Unknown user'}</strong>
                      <span className={`audit-action-tag ${meta.cls}`}>{l.action}</span>
                      <span>
                        {meta.verb} <strong>{resourceLabel(l)}</strong>
                      </span>
                    </div>
                    <p className="audit-desc">{describeLog(l)}</p>
                    <div className="audit-meta">
                      <span className="audit-chip">
                        <User size={11} />
                        {l.user?.email || 'No email'}
                      </span>
                      {l.user?.role && (
                        <span className={`role ${l.user.role}`} style={{ fontSize: 10.5, padding: '2px 8px' }}>
                          {l.user.role}
                        </span>
                      )}
                      <span className="audit-chip">
                        <Globe size={11} />
                        {l.ip || 'Unknown IP'}
                      </span>
                    </div>
                  </div>
                  <time className="audit-time">
                    <Clock3 size={13} />
                    {new Date(l.createdAt).toLocaleString('en-IN', {
                      dateStyle: 'medium',
                      timeStyle: 'short',
                    })}
                  </time>
                </article>
              );
            })
          ) : (
            <div className="empty">No matching activity found.</div>
          )}
        </div>

        <Pagination {...paging} />
      </section>
    </div>
  );
}
