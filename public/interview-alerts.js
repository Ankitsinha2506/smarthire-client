self.addEventListener('push', event => {
  event.waitUntil(self.registration.showNotification('New interview entry', {
    body: 'Open SmartHire to review new entries.', tag: 'interview-arrivals'
  }));
});
self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil(clients.openWindow('/interviews'));
});
