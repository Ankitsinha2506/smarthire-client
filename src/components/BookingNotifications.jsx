import BrowserAlerts from './BrowserAlerts';
import {formatInterviewDate} from '../time';
import {refreshWorkspace, useRefreshEffect} from '../hooks/useWorkspaceRefresh';
import React, {useEffect, useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {Bell, Clock3, CheckCircle2, XCircle, CalendarPlus} from 'lucide-react';
import {api} from '../api';
import {formatInterviewTime} from '../time';
import './booking-requests.css';

export const refreshBookingNotifications = () => window.dispatchEvent(new Event('booking-requests-updated'));
export default function BookingNotifications({role, userId}) {
  const [data, setData] = useState({count: 0, items: []}), [open, setOpen] = useState(false), [error, setError] = useState('');
  const [interviews, setInterviews] = useState({count: 0, items: []}), [interviewError, setInterviewError] = useState(''), [reading, setReading] = useState(false);
  const root = useRef(null);
  const snapshots = useRef({});
  function syncWorkspace(source, result) {
    const signature = JSON.stringify([result.count, result.items]);
    const previous = snapshots.current[source];
    snapshots.current[source] = signature;
    if (previous !== undefined && previous !== signature) refreshWorkspace();
  }
  const seenEntries = useRef(null);
  const [entryAlert, setEntryAlert] = useState('');
  useEffect(() => {
    if (!snapshots.current.interviews) return;
    const entries = interviews.items.filter(item => item.source !== 'support');
    const ids = entries.map(item => item.source + ':' + item._id);
    const fresh = seenEntries.current && entries.filter((_, i) => !seenEntries.current.has(ids[i]));
    if (fresh?.length) setEntryAlert(fresh.length === 1 ? 'New interview entry for ' + fresh[0].candidateName : fresh.length + ' new interview entries');
    seenEntries.current ??= new Set();
    ids.forEach(id => seenEntries.current.add(id));
  }, [interviews]);
  const seenSupport = useRef(new Set());
  const [supportPopup, setSupportPopup] = useState(null);
  useEffect(() => {
    const incoming = interviews.items.filter(item => item.source === 'support' && !seenSupport.current.has(item._id));
    incoming.forEach(item => seenSupport.current.add(item._id));
    if(incoming.length) setSupportPopup(incoming[0]);
  }, [interviews]);
  const count = data.count + interviews.count;
  useRefreshEffect(() => {
    let controller;
    const load = () => {
      if (document.hidden) return;
      controller?.abort(); controller = new AbortController();
      const signal = controller.signal;
      api('/interview-notifications', {signal}).then(result => {if (!signal.aborted) {syncWorkspace('interviews', result); setInterviews(result); setInterviewError(result.warning || '')}}).catch(error => {if (!signal.aborted && error.name !== 'AbortError') setInterviewError('New interview notifications could not be refreshed.')});
      api('/booking-requests/notifications', {signal}).then(result => {if (!signal.aborted) {syncWorkspace('bookings', result); setData(result); setError('')}}).catch(error => {if (!signal.aborted && error.name !== 'AbortError') setError('Notifications could not be refreshed.')});
    };
    load();
    const interval = setInterval(load, 10000);
    window.addEventListener('booking-requests-updated', load);
    window.addEventListener('focus', load);
    document.addEventListener('visibilitychange', load);
    return () => {clearInterval(interval); controller?.abort(); window.removeEventListener('booking-requests-updated', load); window.removeEventListener('focus', load); document.removeEventListener('visibilitychange', load)};
  }, [role, userId]);
  useEffect(() => {
    const close = event => {if (!root.current?.contains(event.target)) setOpen(false)};
    const escape = event => {if (event.key === 'Escape') setOpen(false)};
    document.addEventListener('pointerdown', close); document.addEventListener('keydown', escape);
    return () => {document.removeEventListener('pointerdown', close); document.removeEventListener('keydown', escape)};
  }, []);
  async function markRead(items) {
    setReading(true);
    try {
      for (const source of ['database', 'google-sheet', 'support']) {
        const ids = items.filter(item => item.source === source).map(item => item._id);
        if (ids.length) await api('/interview-notifications/read', {method: 'PATCH', body: JSON.stringify({source, ids})});
      }
      setInterviewError('');
    } catch {setInterviewError('Could not mark notifications as read. Please retry.')}
    finally {setReading(false); refreshBookingNotifications()}
  }
  return <div className="booking-notifications" ref={root}>
    {entryAlert && !supportPopup && <div className="support-popup" role="alert"><strong>{entryAlert}</strong><button className="secondary" onClick={() => {setOpen(true); setEntryAlert('')}}>View notifications</button><button className="secondary" onClick={() => setEntryAlert('')}>Dismiss</button></div>}
    <>{supportPopup && <div className="support-popup" role="alert"><strong>{supportPopup.kind === 'reminder' ? 'Interview reminder' : 'Support assigned'}: {supportPopup.candidateName}</strong><p>Please be available 10 minutes before {formatInterviewTime(supportPopup.interviewTime)} IST.</p><p>Contact: {supportPopup.candidateMobile || 'Not provided'}</p><button className="secondary" onClick={() => {setOpen(true); setSupportPopup(null)}}>View details</button><button className="secondary" onClick={() => setSupportPopup(null)}>Dismiss</button></div>}</>
    <button className="theme-toggle booking-bell" aria-label={`Notifications: ${count} pending or unread`} aria-expanded={open} onClick={() => setOpen(value => !value)}><Bell size={19}/>{count > 0 && <b>{count > 99 ? '99+' : count}</b>}</button>
    {open && <div className="booking-notification-panel"><header><strong>Notifications</strong><span aria-live="polite">{count} pending / unread</span></header><BrowserAlerts/>
      <div className="notification-section-heading"><strong>Interviews & support · {interviews.count}</strong>{interviews.items.length > 0 && <button disabled={reading} onClick={() => markRead(interviews.items)}>{reading ? 'Saving…' : 'Mark displayed as read'}</button>}</div>
      {interviewError && <p role="alert">{interviewError}</p>}
      <div className="interview-notification-list">
        {interviews.items.length ? interviews.items.map(item => <div className="interview-notification-item" key={`${item.source}-${item._id}`}>
          <CalendarPlus size={19}/><div>{item.source !== 'support' && <Link to={`/interviews?entry=${encodeURIComponent(item._id)}`} onClick={() => setOpen(false)}>View interview details</Link>}<strong>{item.source === 'support' ? `${item.kind === 'reminder' ? 'Reminder: support' : 'Assigned to support'} ` : ''}{item.candidateName}</strong>
          <small>{item.interviewDate ? formatInterviewDate(item.interviewDate) : 'Date not provided'} · {formatInterviewTime(item.interviewTime)}</small>
          {item.source === 'support' && <><small>Be available 10 minutes early · IST</small><small>Contact: {item.candidateMobile || 'Not provided'}</small></>}
          <small className="notification-technology">{item.technology || 'Technology not provided'}</small>
          <small>{item.companyName}{item.source === 'google-sheet' ? ' · Google Form' : ''}</small></div>
          <button disabled={reading} title="Mark as read" aria-label={`Mark notification for ${item.candidateName} as read`} onClick={() => markRead([item])}><CheckCircle2 size={17}/></button>
        </div>) : <p>No new interviews.</p>}
      </div>
      <div className="notification-section-heading"><strong>Booking requests</strong><span>{data.count} {role === 'admin' ? 'pending' : 'unread'}</span></div>
      {error && <p role="alert">{error}</p>}
      {data.items.length ? data.items.map(item => <Link key={item._id} to={`/booking-requests?entry=${encodeURIComponent(item._id)}`} onClick={() => {setOpen(false); refreshBookingNotifications()}}>
        {item.status === 'Pending' ? <Clock3 size={19}/> : item.status === 'Approved' ? <CheckCircle2 size={19}/> : <XCircle size={19}/>}
        <span><strong>{role === 'admin' ? `${item.staff?.name || 'Staff'} requested an interview slot` : `Your interview slot is ${item.status.toLowerCase()} by admin`}</strong><small>{item.details.candidateName} · {formatInterviewDate(item.details.interviewDate)} · {formatInterviewTime(item.details.interviewTime)}</small><small>{item.details.technology}</small></span>
      </Link>) : <p>No {role === 'admin' ? 'pending requests' : 'unread notifications'}.</p>}
      <Link className="booking-notification-footer" to="/booking-requests" onClick={() => {setOpen(false); refreshBookingNotifications()}}>View all booking requests</Link>
    </div>}
  </div>;
}
