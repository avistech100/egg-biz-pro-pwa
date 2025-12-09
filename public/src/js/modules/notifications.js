class NotificationsModule {
    static swRegistration = null;
    static notificationPermission = null;

    static async init() {
        await this.checkNotificationPermission();
        await this.registerServiceWorker();
        await this.setupNotificationListeners();
    }

    static async checkNotificationPermission() {
        if (!('Notification' in window)) {
            console.warn('This browser does not support notifications');
            return false;
        }

        this.notificationPermission = Notification.permission;
        
        if (this.notificationPermission === 'default') {
            // We'll request permission when user tries to enable notifications
            return false;
        }
        
        return this.notificationPermission === 'granted';
    }

    static async requestPermission() {
        if (!('Notification' in window)) {
            toastr.error('Your browser does not support notifications');
            return false;
        }

        try {
            const permission = await Notification.requestPermission();
            this.notificationPermission = permission;
            
            if (permission === 'granted') {
                toastr.success('Notifications enabled!');
                await this.subscribeToPush();
                return true;
            } else {
                toastr.warning('Notifications permission denied');
                return false;
            }
        } catch (error) {
            console.error('Error requesting notification permission:', error);
            toastr.error('Failed to request notification permission');
            return false;
        }
    }

    static async registerServiceWorker() {
        if (!('serviceWorker' in navigator)) {
            console.warn('Service workers are not supported');
            return;
        }

        try {
            this.swRegistration = await navigator.serviceWorker.register('/service-worker.js');
            console.log('Service Worker registered:', this.swRegistration);
        } catch (error) {
            console.error('Service Worker registration failed:', error);
        }
    }

    static async subscribeToPush() {
        if (!this.swRegistration) {
            console.warn('Service Worker not registered');
            return;
        }

        try {
            const subscription = await this.swRegistration.pushManager.subscribe({
                userVisibleOnly: true,
                applicationServerKey: this.urlBase64ToUint8Array('YOUR_VAPID_PUBLIC_KEY')
            });

            // Send subscription to server
            await this.saveSubscription(subscription);
            console.log('Push subscription successful');
        } catch (error) {
            console.error('Failed to subscribe to push:', error);
        }
    }

    static urlBase64ToUint8Array(base64String) {
        const padding = '='.repeat((4 - base64String.length % 4) % 4);
        const base64 = (base64String + padding)
            .replace(/\-/g, '+')
            .replace(/_/g, '/');

        const rawData = window.atob(base64);
        const outputArray = new Uint8Array(rawData.length);

        for (let i = 0; i < rawData.length; ++i) {
            outputArray[i] = rawData.charCodeAt(i);
        }
        return outputArray;
    }

    static async saveSubscription(subscription) {
        try {
            await db.collection('pushSubscriptions').add({
                subscription: JSON.stringify(subscription),
                userId: authManager.currentUser.uid,
                userRole: authManager.userRole,
                branch: authManager.userData.branch || 'main',
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (error) {
            console.error('Error saving subscription:', error);
        }
    }

    static async setupNotificationListeners() {
        if ('serviceWorker' in navigator) {
            navigator.serviceWorker.addEventListener('message', (event) => {
                this.handleServiceWorkerMessage(event.data);
            });
        }

        // Listen for Firebase messages
        if (firebase.messaging) {
            try {
                const messaging = firebase.messaging();
                
                // Request permission and get token
                const token = await messaging.getToken();
                if (token) {
                    await this.saveFCMToken(token);
                }

                // Handle incoming messages
                messaging.onMessage((payload) => {
                    this.showLocalNotification(payload);
                });
            } catch (error) {
                console.error('Firebase Messaging error:', error);
            }
        }
    }

    static async saveFCMToken(token) {
        try {
            await db.collection('fcmTokens').doc(authManager.currentUser.uid).set({
                token: token,
                userId: authManager.currentUser.uid,
                userRole: authManager.userRole,
                branch: authManager.userData.branch || 'main',
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            }, { merge: true });
        } catch (error) {
            console.error('Error saving FCM token:', error);
        }
    }

    static showLocalNotification(payload) {
        const { title, body, icon, data } = payload.notification || payload;
        
        if (this.notificationPermission === 'granted') {
            const notification = new Notification(title || 'EggBiz Pro', {
                body: body || 'New notification',
                icon: icon || '/src/images/icons/icon-72x72.png',
                data: data,
                tag: 'eggbiz-notification'
            });

            notification.onclick = () => {
                window.focus();
                notification.close();
                
                // Handle notification click
                if (data && data.action) {
                    this.handleNotificationAction(data.action, data.payload);
                }
            };
        }
    }

    static handleServiceWorkerMessage(message) {
        switch (message.type) {
            case 'NEW_SALE':
                this.showNotification('New Sale', `New sale recorded: ${message.data.amount}`);
                break;
            case 'LOW_STOCK':
                this.showNotification('Low Stock Alert', `Low inventory: ${message.data.product}`);
                break;
            case 'DEBT_DUE':
                this.showNotification('Debt Due', `Debt due: ${message.data.customer}`);
                break;
            case 'SYNC_COMPLETE':
                this.showNotification('Sync Complete', 'Offline data synced successfully');
                break;
        }
    }

    static showNotification(title, body, data = null) {
        if (this.notificationPermission !== 'granted') {
            return;
        }

        const options = {
            body: body,
            icon: '/src/images/icons/icon-72x72.png',
            badge: '/src/images/icons/icon-72x72.png',
            tag: 'eggbiz-notification',
            data: data,
            actions: data ? [
                {
                    action: 'view',
                    title: 'View'
                },
                {
                    action: 'dismiss',
                    title: 'Dismiss'
                }
            ] : []
        };

        if ('showNotification' in self.registration) {
            self.registration.showNotification(title, options);
        } else {
            new Notification(title, options);
        }
    }

    static handleNotificationAction(action, payload) {
        switch (action) {
            case 'view_sale':
                authManager.loadModule('sales');
                break;
            case 'view_inventory':
                authManager.loadModule('inventory');
                break;
            case 'view_debt':
                authManager.loadModule('debts');
                break;
            default:
                console.log('Unknown notification action:', action);
        }
    }

    static async sendNotificationToUser(userId, title, body, data = null) {
        try {
            // Get user's FCM token
            const tokenDoc = await db.collection('fcmTokens').doc(userId).get();
            if (!tokenDoc.exists) {
                console.warn('User does not have FCM token');
                return;
            }

            const token = tokenDoc.data().token;
            
            // Send notification via Firebase Cloud Messaging
            // This would require a backend server in production
            // For now, we'll just show a local notification
            this.showLocalNotification({
                notification: { title, body },
                data: data
            });

        } catch (error) {
            console.error('Error sending notification:', error);
        }
    }

    static async sendNotificationToRole(role, title, body, data = null) {
        try {
            const tokensSnapshot = await db.collection('fcmTokens')
                .where('userRole', '==', role)
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();

            tokensSnapshot.forEach(doc => {
                this.sendNotificationToUser(doc.id, title, body, data);
            });

        } catch (error) {
            console.error('Error sending notification to role:', error);
        }
    }

    static async scheduleDailyReport() {
        // Schedule daily report notification
        const now = new Date();
        const reportTime = new Date();
        reportTime.setHours(18, 0, 0, 0); // 6:00 PM

        if (now > reportTime) {
            reportTime.setDate(reportTime.getDate() + 1);
        }

        const timeUntilReport = reportTime.getTime() - now.getTime();

        setTimeout(async () => {
            await this.sendDailyReport();
            // Schedule next day
            this.scheduleDailyReport();
        }, timeUntilReport);
    }

    static async sendDailyReport() {
        try {
            // Get today's sales
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            
            const salesSnapshot = await db.collection('sales')
                .where('timestamp', '>=', today)
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();

            let totalSales = 0;
            salesSnapshot.forEach(doc => {
                totalSales += doc.data().totalAmount || 0;
            });

            const title = 'Daily Sales Report';
            const body = `Today's total sales: ₹${totalSales.toFixed(2)}`;

            await this.sendNotificationToRole('admin', title, body);
            await this.sendNotificationToRole('manager', title, body);

        } catch (error) {
            console.error('Error sending daily report:', error);
        }
    }

    static async checkAndSendAlerts() {
        try {
            // Check for low stock
            const inventorySnapshot = await db.collection('inventory')
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();

            inventorySnapshot.forEach(doc => {
                const item = doc.data();
                if ((item.crates || 0) < 10) { // Low stock threshold
                    this.sendNotificationToRole('manager', 'Low Stock Alert', 
                        `Low inventory: ${item.eggType} - ${item.crates} crates remaining`);
                }
            });

            // Check for due debts
            const today = new Date();
            const debtsSnapshot = await db.collection('debts')
                .where('branch', '==', authManager.userData.branch || 'main')
                .where('status', '==', 'pending')
                .get();

            debtsSnapshot.forEach(doc => {
                const debt = doc.data();
                if (debt.dueDate) {
                    const dueDate = debt.dueDate.toDate();
                    const daysUntilDue = Math.ceil((dueDate - today) / (1000 * 60 * 60 * 24));
                    
                    if (daysUntilDue <= 3 && daysUntilDue >= 0) {
                        this.sendNotificationToRole('manager', 'Debt Due Soon', 
                            `${debt.customerName} - ₹${debt.amount.toFixed(2)} due in ${daysUntilDue} days`);
                    }
                }
            });

        } catch (error) {
            console.error('Error checking alerts:', error);
        }
    }

    static async enableNotifications() {
        const enabled = await this.requestPermission();
        
        if (enabled) {
            // Start scheduled notifications
            this.scheduleDailyReport();
            
            // Check for alerts every hour
            setInterval(() => {
                this.checkAndSendAlerts();
            }, 60 * 60 * 1000); // Every hour
            
            // Initial check
            this.checkAndSendAlerts();
        }
        
        return enabled;
    }

    static async disableNotifications() {
        try {
            if (this.swRegistration) {
                const subscription = await this.swRegistration.pushManager.getSubscription();
                if (subscription) {
                    await subscription.unsubscribe();
                }
            }

            // Remove FCM token
            if (authManager.currentUser) {
                await db.collection('fcmTokens').doc(authManager.currentUser.uid).delete();
            }

            toastr.success('Notifications disabled');
        } catch (error) {
            console.error('Error disabling notifications:', error);
            toastr.error('Failed to disable notifications');
        }
    }
}