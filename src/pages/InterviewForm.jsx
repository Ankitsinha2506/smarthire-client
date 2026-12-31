import { interviewSteps, validateInterviewStep } from '../utils/interviewSteps';
import './interview-wizard.css';
import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  UserRound,
  Building2,
  CalendarClock,
  LockKeyhole,
} from 'lucide-react';
import { api } from '../api';
import { refreshBookingNotifications } from '../components/BookingNotifications';
import { useAuth } from '../App';

const technologies = [
  'SQL Support / Developer',
  'AWS / DevOps',
  'Testing',
  'Power BI / Tableau / Data Analytics',
  'Data Science',
  'Python Developer',
  'AR Caller',
  'Medical Coding / Billing',
  'DV360',
  'OSI Soft PI',
  'Full Stack Developer',
  'AI Engineer',
  'Java Developer',
  '.NET Developer',
  'Other',
];
const roundOptions = [
  'Test',
  'Round 1',
  'Round 2',
  'Round 3',
  'AI Interview',
  'Manager Round',
  'Final Round',
  'Other',
];
const initial = {
  candidateName: '',
  interviewDate: '',
  interviewTime: '',
  candidateMobile: '',
  candidateEmail: '',
  technology: '',
  companyName: '',
  hrName: '',
  hrEmail: '',
  hrMobile: '',
  rounds: [],
  status: 'Scheduled',
  selectedCompanyName: '',
  remarks: '',
  requestedStaff: '',
};
const nameOnly = (value) => value.replace(/[^A-Za-z\s]/g, '');
const mobileOnly = (value) => value.replace(/\D/g, '').slice(0, 10);
const todayISO = () => {
  const date = new Date();
  date.setMinutes(date.getMinutes() - date.getTimezoneOffset());
  return date.toISOString().slice(0, 10);
};

const STEP_META = [
  { icon: UserRound, desc: 'Personal details and preferred technology' },
  { icon: CalendarClock, desc: 'Pick interview date, time, and round' },
  { icon: Building2, desc: 'Company, HR contact, and optional support staff' },
];

export default function InterviewForm() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const profileLocked = user.role === 'user';
  const techStorageKey = `smarthire_last_tech_${user?.id || user?._id || user?.email || 'guest'}`;

  const [data, setData] = useState(() => {
    let savedTech = '';
    try {
      savedTech = localStorage.getItem(techStorageKey) || '';
    } catch {}
    return {
      ...initial,
      technology: savedTech,
      ...(profileLocked
        ? {
            candidateName: user.name,
            candidateEmail: user.email,
            candidateMobile: user.phone || '',
          }
        : {}),
    };
  });

  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [staffOptions, setStaffOptions] = useState([]);
  const [otherRound, setOtherRound] = useState(false);
  const [customRound, setCustomRound] = useState('');
  const [otherTech, setOtherTech] = useState(() => {
    let savedTech = '';
    try {
      savedTech = localStorage.getItem(techStorageKey) || '';
    } catch {}
    return Boolean(savedTech && !technologies.slice(0, -1).includes(savedTech));
  });
  const [customTech, setCustomTech] = useState(() => {
    let savedTech = '';
    try {
      savedTech = localStorage.getItem(techStorageKey) || '';
    } catch {}
    return savedTech && !technologies.slice(0, -1).includes(savedTech) && savedTech !== 'Other'
      ? savedTech
      : '';
  });
  const [step, setStep] = useState(0);

  useEffect(() => {
    api('/interviews/support-staff-options')
      .then((list) => setStaffOptions(Array.isArray(list) ? list : []))
      .catch(() => {});
  }, []);

  const set = (key, value) => {
    if (key === 'technology') {
      try {
        if (value) localStorage.setItem(techStorageKey, value);
        else localStorage.removeItem(techStorageKey);
      } catch {}
    }
    setData((current) => ({ ...current, [key]: value }));
  };

  const chooseTechnology = (value) => {
    if (value === 'Other') {
      setOtherTech(true);
      set('technology', customTech.trim());
    } else {
      setOtherTech(false);
      set('technology', value);
    }
  };

  const updateCustomTechnology = (value) => {
    setCustomTech(value);
    set('technology', value.trim());
  };

  const chooseRound = (round) => {
    if (round === 'Other') {
      setOtherRound(true);
      set('rounds', customRound.trim() ? [customRound.trim()] : []);
    } else {
      setOtherRound(false);
      set('rounds', [round]);
    }
  };

  const updateCustomRound = (value) => {
    setCustomRound(value);
    set('rounds', value.trim() ? [value.trim()] : []);
  };

  const jumpToStep = (target) => {
    if (target < step) {
      setError('');
      setStep(target);
      return;
    }
    if (target > step) {
      for (let idx = step; idx < target; idx++) {
        const message = validateInterviewStep(data, idx, todayISO());
        if (message) {
          setStep(idx);
          setError(message);
          return;
        }
      }
      setError('');
      setStep(target);
    }
  };

  async function submit(event) {
    event.preventDefault();
    setError('');
    if (busy) return;
    if (step < 2) {
      const message = validateInterviewStep(data, step, todayISO());
      if (message) return setError(message);
      setStep((current) => current + 1);
      return;
    }
    for (let index = 0; index < 3; index++) {
      const message = validateInterviewStep(data, index, todayISO());
      if (message) {
        setStep(index);
        setError(message);
        return;
      }
    }
    setBusy(true);
    try {
      const form = new FormData();
      Object.entries(data).forEach(([key, value]) =>
        form.append(key, key === 'rounds' ? JSON.stringify(value) : value),
      );
      const result = await api('/interviews', { method: 'POST', body: form });
      if (result.pendingApproval) {
        refreshBookingNotifications();
        navigate('/booking-requests', { state: { message: result.message } });
      } else {
        navigate('/interviews');
      }
    } catch (e) {
      setError(e.message);
    } finally {
      setBusy(false);
    }
  }

  const StepIcon = STEP_META[step].icon;

  return (
    <form className="interview-wizard" onSubmit={submit}>
      <div className="iw-pagehead">
        <div>
          <span className="eyebrow">NEW INTERVIEW</span>
          <h1>Book your slot</h1>
          <p>
            {user.role === 'staff'
              ? 'Submit your request for admin approval. Your slot is booked after approval.'
              : 'Your registered profile is filled automatically — complete 3 quick steps.'}
          </p>
        </div>
      </div>

      <div className="iw-shell">
        <div className="iw-tabs-bar">
          <ol className="iw-steps" aria-label="Booking steps">
            {interviewSteps.map((title, index) => {
              const status = index === step ? 'current' : index < step ? 'complete' : '';
              return (
                <li key={title}>
                  <button
                    type="button"
                    className={`iw-step ${status}`}
                    aria-current={index === step ? 'step' : undefined}
                    onClick={() => jumpToStep(index)}
                  >
                    <span className="iw-step-num">
                      {index < step ? <Check size={14} /> : index + 1}
                    </span>
                    <span className="iw-step-label">{title}</span>
                  </button>
                </li>
              );
            })}
          </ol>
          <span className="iw-step-pill">Step {step + 1} of 3</span>
        </div>

        <div className="iw-body">
          <div className="iw-section-head">
            <span className="iw-section-icon">
              <StepIcon size={19} />
            </span>
            <div>
              <h2>{interviewSteps[step]}</h2>
              <p>{STEP_META[step].desc}</p>
            </div>
          </div>

          {error && (
            <div className="alert" role="alert" style={{ marginBottom: 14 }}>
              {error}
            </div>
          )}

          {step === 0 && (
            <>
              {profileLocked && (
                <div className="iw-lock-note">
                  <LockKeyhole size={14} />
                  <span>Protected profile details are reused automatically for every booking.</span>
                </div>
              )}
              <div className="iw-grid">
                <Field label="Candidate name" required>
                  <input
                    required
                    pattern="[A-Za-z ]+"
                    readOnly={profileLocked}
                    value={data.candidateName}
                    onChange={(e) => set('candidateName', nameOnly(e.target.value))}
                  />
                </Field>
                <Field label="Candidate email" required>
                  <input
                    required
                    readOnly={profileLocked}
                    type="email"
                    value={data.candidateEmail}
                    onChange={(e) => set('candidateEmail', e.target.value)}
                  />
                </Field>
                <Field label="Candidate mobile" required>
                  <input
                    required
                    readOnly={profileLocked}
                    inputMode="numeric"
                    maxLength="10"
                    value={data.candidateMobile}
                    onChange={(e) => set('candidateMobile', mobileOnly(e.target.value))}
                  />
                </Field>
                <Field label="Technology" required>
                  <select
                    required={!otherTech}
                    value={otherTech ? 'Other' : data.technology}
                    onChange={(e) => chooseTechnology(e.target.value)}
                  >
                    <option value="">Select technology</option>
                    {technologies.map((x) => (
                      <option key={x}>{x}</option>
                    ))}
                  </select>
                </Field>
                {otherTech && (
                  <div className="iw-full iw-custom-round" style={{ marginTop: 0 }}>
                    <Field label="Specify custom technology" required>
                      <input
                        required
                        value={customTech}
                        onChange={(e) => updateCustomTechnology(e.target.value)}
                        placeholder="e.g., Snowflake, Salesforce, SAP, Cybersecurity"
                        maxLength={80}
                      />
                    </Field>
                  </div>
                )}
              </div>
            </>
          )}

          {step === 1 && (
            <div className="iw-grid">
              <Field label="Interview date" required>
                <input
                  required
                  type="date"
                  min={todayISO()}
                  value={data.interviewDate}
                  onChange={(e) => set('interviewDate', e.target.value)}
                />
              </Field>
              <Field label="Interview time" required>
                <input
                  required
                  type="time"
                  value={data.interviewTime}
                  onChange={(e) => set('interviewTime', e.target.value)}
                />
              </Field>
              <div className="iw-full">
                <span className="iw-label" style={{ display: 'block', marginBottom: 8 }}>
                  Interview round <b>*</b>
                </span>
                <div className="iw-rounds">
                  {roundOptions.map((x) => {
                    const isChecked =
                      x === 'Other' ? otherRound : !otherRound && data.rounds[0] === x;
                    return (
                      <label className={`iw-round ${isChecked ? 'checked' : ''}`} key={x}>
                        <input
                          required={!otherRound}
                          type="radio"
                          name="interviewRound"
                          value={x}
                          checked={isChecked}
                          onChange={() => chooseRound(x)}
                        />
                        <span className="iw-radio-dot" aria-hidden="true" />
                        <span>{x}</span>
                      </label>
                    );
                  })}
                </div>
                {otherRound && (
                  <div className="iw-custom-round">
                    <Field label="Specify custom round" required>
                      <input
                        required
                        value={customRound}
                        onChange={(e) => updateCustomRound(e.target.value)}
                        placeholder="e.g., Client Round, HR Round, Technical Round"
                        maxLength={80}
                      />
                    </Field>
                  </div>
                )}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="iw-grid">
              <Field label="Company name" required>
                <input
                  required
                  value={data.companyName}
                  onChange={(e) => set('companyName', e.target.value)}
                  placeholder="Enter company name"
                />
              </Field>
              <Field label="HR name" required>
                <input
                  required
                  pattern="[A-Za-z ]+"
                  value={data.hrName}
                  onChange={(e) => set('hrName', nameOnly(e.target.value))}
                  placeholder="Recruiter full name"
                />
              </Field>
              <Field label="HR email" required>
                <input
                  required
                  type="email"
                  value={data.hrEmail}
                  onChange={(e) => set('hrEmail', e.target.value)}
                  placeholder="hr@company.com"
                />
              </Field>
              <Field label="HR mobile" required>
                <input
                  required
                  inputMode="numeric"
                  maxLength="10"
                  value={data.hrMobile}
                  onChange={(e) => set('hrMobile', mobileOnly(e.target.value))}
                  placeholder="10-digit mobile number"
                />
              </Field>
              {user.role === 'user' && (
                <div className="iw-full">
                  <Field label="Request support staff (optional)">
                    <select
                      value={data.requestedStaff}
                      onChange={(e) => set('requestedStaff', e.target.value)}
                    >
                      <option value="">No preference</option>
                      {staffOptions.map((person) => (
                        <option key={person._id} value={person._id}>
                          {person.name}
                        </option>
                      ))}
                    </select>
                  </Field>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="iw-footer">
          <button
            type="button"
            className="iw-cancel"
            disabled={busy}
            onClick={() => navigate(-1)}
          >
            Cancel
          </button>
          <div className="iw-footer-right">
            {step > 0 && (
              <button
                type="button"
                className="secondary"
                disabled={busy}
                onClick={() => {
                  setError('');
                  setStep((current) => current - 1);
                }}
              >
                <ArrowLeft size={16} /> Back
              </button>
            )}
            <button type="submit" className="primary" disabled={busy}>
              {step < 2 ? (
                <>
                  Next <ArrowRight size={16} />
                </>
              ) : (
                <>
                  <Check size={16} />
                  {busy
                    ? 'Saving…'
                    : user.role === 'staff'
                      ? 'Request approval'
                      : 'Save interview'}
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </form>
  );
}

function Field({ label, required, children }) {
  return (
    <label className="iw-field">
      <span className="iw-label">
        {label}
        {required && <b>*</b>}
      </span>
      {children}
    </label>
  );
}
