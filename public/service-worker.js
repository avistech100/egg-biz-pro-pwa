const CACHE_NAME = 'eggbiz-pro-v3';
const OFFLINE_URL = '/offline.html';

// 要缓存的资源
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
  '/src/js/modules/cash.js',
  '/src/js/modules/inventory.js',
  '/src/js/modules/reports.js',
  '/src/js/modules/settings.js',
  'https://cdnjs.cloudflare.com/ajax/libs/font-awesome/6.4.0/css/all.min.css',
  'https://cdnjs.cloudflare.com/ajax/libs/toastr.js/latest/toastr.min.css',
  'https://fonts.googleapis.com/css2?family=Poppins:wght@300;400;500;600;700&family=Roboto:wght@300;400;500&display=swap',
  'https://cdnjs.cloudflare.com/ajax/libs/toastr.js/latest/toastr.min.js'
];

// 安装 Service Worker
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

// 激活和清理旧缓存
self.addEventListener('activate', event => {
  const cacheWhitelist = [CACHE_NAME];
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheWhitelist.indexOf(cacheName) === -1) {
            console.log('Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    }).then(() => {
      console.log('Service worker activated');
      return self.clients.claim();
    })
  );
});

// 获取请求
self.addEventListener('fetch', event => {
  // 跳过非 GET 请求
  if (event.request.method !== 'GET') return;

  // 跳过 Firebase 和 API 请求（使用网络优先）
  if (event.request.url.includes('/__/') || 
      event.request.url.includes('firebase') ||
      event.request.url.includes('gstatic') ||
      event.request.url.includes('googleapis')) {
    event.respondWith(
      fetch(event.request)
        .catch(() => {
          // 如果是 Firebase Firestore 请求，返回合适的离线响应
          if (event.request.url.includes('firestore.googleapis.com')) {
            return new Response(JSON.stringify({
              error: 'offline',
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

  // 缓存优先策略用于静态资源
  event.respondWith(
    caches.match(event.request)
      .then(response => {
        if (response) {
          return response;
        }
        
        return fetch(event.request)
          .then(response => {
            // 只缓存成功的响应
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
            // 如果是 HTML 请求，返回离线页面
            if (event.request.headers.get('accept').includes('text/html')) {
              return caches.match('/offline.html');
            }
          });
      })
  );
});

// 后台同步
self.addEventListener('sync', event => {
  if (event.tag === 'sync-offline-data') {
    console.log('Background sync started');
    event.waitUntil(syncOfflineData());
  }
});

// 推送通知
self.addEventListener('push', event => {
  if (!event.data) return;
  
  const data = event.data.json();
  const options = {
    body: data.body || 'New notification from EggBiz Pro',
    icon: '/src/images/icons/icon-72x72.png',
    badge: '/src/images/icons/icon-72x72.png',
    vibrate: [100, 50, 100],
    data: {
      url: data.url || '/',
      dateOfArrival: Date.now()
    },
    actions: [
      {
        action: 'view',
        title: 'View',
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
    self.registration.showNotification(data.title || 'EggBiz Pro', options)
  );
});

// 通知点击
self.addEventListener('notificationclick', event => {
  event.notification.close();
  
  if (event.action === 'close') {
    return;
  }
  
  event.waitUntil(
    clients.matchAll({type: 'window', includeUncontrolled: true})
      .then(windowClients => {
        for (let client of windowClients) {
          if (client.url === '/' && 'focus' in client) {
            return client.focus();
          }
        }
        if (clients.openWindow) {
          return clients.openWindow(event.notification.data.url || '/');
        }
      })
  );
});

// 同步离线数据
async function syncOfflineData() {
  try {
    console.log('Syncing offline data from service worker');
    
    // 通知所有客户端同步开始
    const clients = await self.clients.matchAll();
    clients.forEach(client => {
      client.postMessage({
        type: 'SYNC_STARTED',
        timestamp: new Date().toISOString()
      });
    });
    
    // 注意：实际的同步逻辑在前端代码中实现
    // Service Worker 主要负责触发同步
    
  } catch (error) {
    console.error('Sync error:', error);
  }
}

// 监听来自页面的消息
self.addEventListener('message', event => {
  if (event.data && event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  }
});