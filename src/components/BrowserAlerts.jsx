import React, {useState} from 'react';
import {api} from '../api';

export default function BrowserAlerts() {
  const [message,setMessage] = useState(''), [busy,setBusy] = useState(false);
  async function enable() {
    setBusy(true);
    try {
      if (!('PushManager' in window) || !('serviceWorker' in navigator) || !('Notification' in window)) throw new Error('This browser does not support web push here.');
      if (await Notification.requestPermission() !== 'granted') throw new Error('Allow notifications in your browser settings to receive alerts.');
      const {publicKey} = await api('/web-push/key');
      if (!publicKey) throw new Error('Browser alerts need server configuration.');
      await navigator.serviceWorker.register('/interview-alerts.js');
      const registration = await navigator.serviceWorker.ready;
      const key = Uint8Array.from(atob(publicKey.replace(/-/g,'+').replace(/_/g,'/')), c=>c.charCodeAt(0));
      const subscription = await registration.pushManager.getSubscription() || await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      await api('/web-push',{method:'POST',body:JSON.stringify(subscription)});
      setMessage('Browser alerts are enabled.');
    } catch(error) {setMessage(error.message)}
    finally {setBusy(false)}
  }
  return <div><button className="secondary" onClick={enable} disabled={busy}>Enable browser alerts</button><small role="status">{message}</small></div>;
}
