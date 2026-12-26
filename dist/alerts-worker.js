'use strict';
// Sert uniquement à afficher une notification sur Android et à rouvrir la bonne discussion.
// Aucun cache et aucune interception réseau.
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(async (pages) => {
      const page = pages[0];
      if (!page) return self.clients.openWindow('./');
      await page.focus().catch(() => {});
      page.postMessage({ type: 'kumo-visit', target: event.notification.data });
    }),
  );
});
