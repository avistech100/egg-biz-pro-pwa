class OfflineSyncManager {
    constructor() {
        this.offlineQueue = [];
        this.isSyncing = false;
        this.init();
    }

    init() {
        // Load offline queue from localStorage
        this.loadOfflineQueue();
        
        // Listen for online event to sync
        window.addEventListener('online', () => this.syncOfflineData());
        
        // Periodically check for sync
        setInterval(() => {
            if (navigator.onLine && this.offlineQueue.length > 0 && !this.isSyncing) {
                this.syncOfflineData();
            }
        }, 30000); // Every 30 seconds
    }

    loadOfflineQueue() {
        try {
            const queue = localStorage.getItem('offlineQueue');
            this.offlineQueue = queue ? JSON.parse(queue) : [];
        } catch (error) {
            console.error('Error loading offline queue:', error);
            this.offlineQueue = [];
        }
    }

    saveOfflineQueue() {
        try {
            localStorage.setItem('offlineQueue', JSON.stringify(this.offlineQueue));
        } catch (error) {
            console.error('Error saving offline queue:', error);
        }
    }

    addToQueue(collection, data, action = 'create') {
        const queueItem = {
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            collection: collection,
            data: data,
            action: action,
            timestamp: new Date().toISOString(),
            userId: authManager?.currentUser?.uid,
            branch: authManager?.userData?.branch || 'main'
        };

        this.offlineQueue.push(queueItem);
        this.saveOfflineQueue();
        
        // Register for background sync if available
        if ('serviceWorker' in navigator && 'SyncManager' in window) {
            navigator.serviceWorker.ready.then(registration => {
                registration.sync.register('sync-offline-data');
            });
        }
        
        return queueItem.id;
    }

    async syncOfflineData() {
        if (this.isSyncing || this.offlineQueue.length === 0) {
            return;
        }

        this.isSyncing = true;
        toastr.info(`Syncing ${this.offlineQueue.length} offline records...`);

        const successfulSyncs = [];
        const failedSyncs = [];

        for (let i = 0; i < this.offlineQueue.length; i++) {
            const item = this.offlineQueue[i];
            
            try {
                let result;
                
                switch(item.action) {
                    case 'create':
                        result = await db.collection(item.collection).add({
                            ...item.data,
                            synced: true,
                            offlineId: item.id,
                            offlineTimestamp: item.timestamp,
                            syncTimestamp: firebase.firestore.FieldValue.serverTimestamp()
                        });
                        break;
                        
                    case 'update':
                        if (item.data.id) {
                            result = await db.collection(item.collection).doc(item.data.id).update({
                                ...item.data,
                                synced: true,
                                offlineId: item.id,
                                syncTimestamp: firebase.firestore.FieldValue.serverTimestamp()
                            });
                        }
                        break;
                        
                    case 'delete':
                        if (item.data.id) {
                            result = await db.collection(item.collection).doc(item.data.id).delete();
                        }
                        break;
                }

                successfulSyncs.push(item.id);
                
            } catch (error) {
                console.error('Error syncing item:', item, error);
                failedSyncs.push({ id: item.id, error: error.message });
                
                // If it's a network error, keep in queue
                if (!error.message.includes('network') && !error.message.includes('offline')) {
                    // Remove from queue if it's not a network error
                    successfulSyncs.push(item.id);
                }
            }
        }

        // Remove successfully synced items
        this.offlineQueue = this.offlineQueue.filter(item => 
            !successfulSyncs.includes(item.id)
        );
        
        this.saveOfflineQueue();
        this.isSyncing = false;

        if (successfulSyncs.length > 0) {
            toastr.success(`${successfulSyncs.length} records synced successfully!`);
            
            // Refresh relevant parts of the UI
            if (authManager) {
                authManager.loadDashboardStats();
            }
        }

        if (failedSyncs.length > 0) {
            console.warn(`${failedSyncs.length} records failed to sync:`, failedSyncs);
            toastr.warning(`${failedSyncs.length} records failed to sync. Will retry.`);
        }
    }

    getQueueLength() {
        return this.offlineQueue.length;
    }

    clearQueue() {
        if (confirm('Clear all offline data? This cannot be undone.')) {
            this.offlineQueue = [];
            this.saveOfflineQueue();
            toastr.success('Offline queue cleared');
        }
    }

    // For specific collections like cash updates
    async syncCashTransaction(transaction) {
        if (!navigator.onLine) {
            this.addToQueue('cash_transactions', transaction, 'create');
            return { success: false, offline: true };
        }

        try {
            // Try to sync immediately
            const result = await CashModule.updateCash(transaction);
            return result;
        } catch (error) {
            // If fails, add to queue
            if (error.message.includes('network') || error.message.includes('offline')) {
                this.addToQueue('cash_transactions', transaction, 'create');
                return { success: false, offline: true };
            }
            throw error;
        }
    }
}

// Initialize Offline Sync Manager
const offlineSyncManager = new OfflineSyncManager();