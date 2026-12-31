import React, { useMemo, useState } from 'react';
import {
  KeyRound,
  ShieldCheck,
  Eye,
  EyeOff,
  CheckCircle2,
  Circle,
  Lock,
  Info,
} from 'lucide-react';
import { api } from '../api';
import { useAuth } from '../App';
import './change-password.css';

function PwdInput({ id, value, onChange, placeholder, autoComplete }) {
  const [show, setShow] = useState(false);
  return (
    <div className="pwd-wrap">
      <input
        id={id}
        required
        type={show ? 'text' : 'password'}
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        autoComplete={autoComplete}
        minLength={8}
      />
      <button
        type="button"
        className="pwd-toggle"
        onClick={() => setShow((s) => !s)}
        aria-label={show ? 'Hide password' : 'Show password'}
        aria-pressed={show}
      >
        {show ? <EyeOff size={16} /> : <Eye size={16} />}
      </button>
    </div>
  );
}

const STRENGTH_LABELS = ['', 'Weak', 'Fair', 'Good', 'Strong'];

export default function ChangePassword() {
  const { user } = useAuth();
  const [data, setData] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const [busy, setBusy] = useState(false);

  const checks = useMemo(() => {
    const pwd = data.newPassword;
    return [
      { label: 'At least 8 characters', ok: pwd.length >= 8 },
      { label: 'Uppercase and lowercase letters', ok: /[a-z]/.test(pwd) && /[A-Z]/.test(pwd) },
      { label: 'At least one number', ok: /\d/.test(pwd) },
      { label: 'At least one symbol (!@#$…)', ok: /[^A-Za-z0-9]/.test(pwd) },
      {
        label: 'Matches confirmation password',
        ok: pwd.length >= 8 && pwd === data.confirmPassword,
      },
    ];
  }, [data.newPassword, data.confirmPassword]);

  const strength = checks.slice(0, 4).filter((c) => c.ok).length;
  const hasConfirm = data.confirmPassword.length > 0;
  const isMatch = data.newPassword === data.confirmPassword;

  async function submit(event) {
    event.preventDefault();
    setError('');
    setNotice('');
    if (data.newPassword !== data.confirmPassword) {
      return setError('New password and confirmation do not match');
    }
    setBusy(true);
    try {
      const result = await api('/auth/change-password', {
        method: 'POST',
        body: JSON.stringify(data),
      });
      setNotice(result.message);
      setData({ currentPassword: '', newPassword: '', confirmPassword: '' });
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="cp-page">
      <header className="cp-header">
        <div>
          <span className="eyebrow">ACCOUNT SECURITY</span>
          <h1>Change password</h1>
          <p>Keep your SmartHire account secure with a strong, unique password.</p>
        </div>
        <div className="cp-badge">
          <ShieldCheck size={16} />
          Session protected
        </div>
      </header>

      <div className="cp-grid">
        <section className="cp-card">
          <div className="cp-card-head">
            <span className="cp-icon">
              <KeyRound size={22} />
            </span>
            <div>
              <h2>Update credentials</h2>
              <p>Verify your current password before setting a new one.</p>
            </div>
          </div>

          {error && <div className="alert" role="alert">{error}</div>}
          {notice && (
            <div className="success-alert" role="status">
              <ShieldCheck size={17} />
              {notice}
            </div>
          )}

          <form className="cp-form" onSubmit={submit}>
            <label className="cp-field" htmlFor="cp-current">
              Current password
              <PwdInput
                id="cp-current"
                value={data.currentPassword}
                onChange={(e) => setData({ ...data, currentPassword: e.target.value })}
                placeholder="Enter your current password"
                autoComplete="current-password"
              />
            </label>

            <label className="cp-field" htmlFor="cp-new">
              <span className="cp-field-top">
                <span>New password</span>
                {data.newPassword && (
                  <small style={{ color: 'var(--muted)', fontWeight: 600 }}>
                    {STRENGTH_LABELS[strength]}
                  </small>
                )}
              </span>
              <PwdInput
                id="cp-new"
                value={data.newPassword}
                onChange={(e) => setData({ ...data, newPassword: e.target.value })}
                placeholder="Create a strong new password"
                autoComplete="new-password"
              />
              {data.newPassword && (
                <div className="cp-strength">
                  <div className={`cp-strength-bars s${strength}`}>
                    <i /><i /><i /><i />
                  </div>
                  <small>Use a mix of letters, numbers, and symbols for better protection.</small>
                </div>
              )}
            </label>

            <label className="cp-field" htmlFor="cp-confirm">
              <span className="cp-field-top">
                <span>Confirm new password</span>
                {hasConfirm && (
                  isMatch ? (
                    <span className="cp-match-ok"><CheckCircle2 size={13} /> Passwords match</span>
                  ) : (
                    <span className="cp-match-err">Does not match</span>
                  )
                )}
              </span>
              <PwdInput
                id="cp-confirm"
                value={data.confirmPassword}
                onChange={(e) => setData({ ...data, confirmPassword: e.target.value })}
                placeholder="Re-enter your new password"
                autoComplete="new-password"
              />
            </label>

            <button className="primary wide cp-submit" disabled={busy}>
              <Lock size={16} />
              {busy ? 'Updating password…' : 'Update password'}
            </button>
          </form>
        </section>

        <aside className="cp-side">
          {user && (
            <div className="cp-account">
              <span className="cp-avatar">
                {String(user.name || 'U').slice(0, 2).toUpperCase()}
              </span>
              <div style={{ minWidth: 0, flex: 1 }}>
                <strong>{user.name}</strong>
                <small>{user.email}</small>
              </div>
              <span className={`role ${user.role}`}>{user.role}</span>
            </div>
          )}

          <div className="cp-card" style={{ padding: 22 }}>
            <h3 style={{ margin: 0, fontSize: 15 }}>Password guidelines</h3>
            <ul className="cp-rules">
              {checks.map((item) => (
                <li key={item.label} className={item.ok ? 'ok' : ''}>
                  {item.ok ? <CheckCircle2 size={16} /> : <Circle size={16} />}
                  <span>{item.label}</span>
                </li>
              ))}
            </ul>
          </div>

          <div className="cp-note">
            <Info size={16} />
            <span>
              After changing your password, older sign-in sessions are automatically invalidated for your security.
            </span>
          </div>
        </aside>
      </div>
    </div>
  );
}
