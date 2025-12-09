const CACHE_NAME = 'eggbiz-pro-v2';
const urlsToCache = [
  '/',
  '/index.html',
  '/manifest.json',
  '/src/js/firebase-config.js',
  '/src/js/auth.js',
  '/src/js/database.js',
  '/src/js/offline-sync.js',
  '/src/js/ui.js',
  '/src/js/app.js',
  '/src/js/modules/customers.js',
  '/src/js/modules/debts.js',
  '/src/js/modules/inventory.js',
  '/src/js/modules/reports.js',
  '/src/js/modules/settings.js',
  '/src/js/modules/cash.js',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/toastr.js/latest/toastr.min.css',
  'https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&family=Roboto:wght@300;400;500&display=swap'
];

// Install Service Worker
self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('Opened cache');
        return cache.addAll(urlsToCache);
      })
      .then(() => self.skipWaiting())
  );
});

// Activate and clean old caches
self.addEventListener('activate', event => {
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

// Network-first strategy for dynamic content
self.addEventListener('fetch', event => {
  // Don't cache API calls - use network first
  if (event.request.url.includes('/__/') || 
      event.request.url.includes('firebase') ||
      event.request.url.includes('gstatic')) {
    event.respondWith(
      fetch(event.request)
        .catch(() => {
          // If network fails and it's a Firebase request, return appropriate response
          if (event.request.url.includes('firestore')) {
            return new Response(JSON.stringify({
              message: 'You are offline. Data will sync when back online.'
            }), {
              headers: { 'Content-Type': 'application/json' }
            });
          }
          return caches.match(event.request);
        })
    );
    return;
  }

  // Cache-first strategy for static assets
  event.respondWith(
    caches.match(event.request)
      .then(response => {
        if (response) {
          return response;
        }
        
        return fetch(event.request)
          .then(response => {
            // Don't cache if not successful
            if (!response || response.status !== 200 || response.type !== 'basic') {
              return response;
            }
            
            const responseToCache = response.clone();
            caches.open(CACHE_NAME)
              .then(cache => {
                cache.put(event.request, responseToCache);
              });
            
            return response;
          })
          .catch(() => {
            // Return offline page for HTML requests
            if (event.request.headers.get('accept').includes('text/html')) {
              return caches.match('/offline.html');
            }
          });
      })
  );
});

// Background sync for offline data
self.addEventListener('sync', event => {
  if (event.tag === 'sync-offline-data') {
    event.waitUntil(syncOfflineData());
  }
});

async function syncOfflineData() {
  try {
    const db = await openOfflineDatabase();
    const offlineData = await getAllFromIndexedDB(db, 'offlineQueue');
    
    for (const data of offlineData) {
      try {
        // Send to server (you would implement this based on your backend)
        await sendToServer(data);
        await deleteFromIndexedDB(db, 'offlineQueue', data.id);
      } catch (error) {
        console.error('Sync failed for item:', data.id, error);
      }
    }
    
    // Notify clients that sync is complete
    const clients = await self.clients.matchAll();
    clients.forEach(client => {
      client.postMessage({
        type: 'SYNC_COMPLETE',
        count: offlineData.length
      });
    });
    
  } catch (error) {
    console.error('Sync failed:', error);
  }
}

// IndexedDB helper functions
function openOfflineDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('EggBizOfflineDB', 1);
    
    request.onupgradeneeded = (event) => {
      const db = event.target.result;
      
      if (!db.objectStoreNames.contains('offlineQueue')) {
        const store = db.createObjectStore('offlineQueue', { keyPath: 'id' });
        store.createIndex('timestamp', 'timestamp', { unique: false });
      }
      
      if (!db.objectStoreNames.contains('cache')) {
        db.createObjectStore('cache', { keyPath: 'key' });
      }
    };
    
    request.onsuccess = (event) => resolve(event.target.result);
    request.onerror = (event) => reject(event.target.error);
  });
}

function getAllFromIndexedDB(db, storeName) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], 'readonly');
    const store = transaction.objectStore(storeName);
    const request = store.getAll();
    
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function deleteFromIndexedDB(db, storeName, key) {
  return new Promise((resolve, reject) => {
    const transaction = db.transaction([storeName], 'readwrite');
    const store = transaction.objectStore(storeName);
    const request = store.delete(key);
    
    request.onsuccess = () => resolve();
    request.onerror = () => reject(request.error);
  });
}

// Placeholder for sending data to server
async function sendToServer(data) {
  // Implement based on your backend
  console.log('Sending to server:', data);
  // Example: await fetch('/api/sync', { method: 'POST', body: JSON.stringify(data) });
}

// Push notification handling
self.addEventListener('push', event => {
  const options = {
    body: event.data ? event.data.text() : 'New notification from EggBiz Pro',
    icon: '/src/images/icons/icon-72x72.png',
    badge: '/src/images/icons/icon-72x72.png',
    vibrate: [100, 50, 100],
    data: {
      dateOfArrival: Date.now(),
      primaryKey: 1
    },
    actions: [
      {
        action: 'explore',
        title: 'View Details',
        icon: '/src/images/icons/icon-72x72.png'
      },
      {
        action: 'close',
        title: 'Close',
        icon: '/src/images/icons/icon-72x72.png'
      }
    ]
  };

  event.waitUntil(
    self.registration.showNotification('EggBiz Pro', options)
  );
});

self.addEventListener('notificationclick', event => {
  console.log('Notification click received.');
  event.notification.close();

  event.waitUntil(
    clients.matchAll({type: 'window', includeUncontrolled: true})
      .then(windowClients => {
        for (let client of windowClients) {
          if (client.url === '/' && 'focus' in client) {
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow('/');
        }
      })
  );
});