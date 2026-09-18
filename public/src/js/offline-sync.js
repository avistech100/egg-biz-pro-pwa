class OfflineSyncManager {
    constructor() {
        this.offlineQueue = [];
        this.isSyncing = false;
        this.syncInterval = null;
        this.init();
    }

    init() {
        // 从 localStorage 加载离线队列
        this.loadOfflineQueue();
        
        // 监听在线事件进行同步
        window.addEventListener('online', () => this.syncOfflineData());
        
        // 定期检查同步
        this.syncInterval = setInterval(() => {
            if (navigator.onLine && this.offlineQueue.length > 0 && !this.isSyncing) {
                this.syncOfflineData();
            }
        }, 30000); // 每30秒
        
        // 监听页面可见性变化
        document.addEventListener('visibilitychange', () => {
            if (!document.hidden && navigator.onLine && this.offlineQueue.length > 0) {
                this.syncOfflineData();
            }
        });
    }

    loadOfflineQueue() {
        try {
            const queue = localStorage.getItem('offlineQueue');
            this.offlineQueue = queue ? JSON.parse(queue) : [];
            
            // 清理过期的项目（超过7天）
            const sevenDaysAgo = new Date();
            sevenDaysAgo.setDate(sevenDaysAgo.getDate() - 7);
            
            this.offlineQueue = this.offlineQueue.filter(item => {
                const itemDate = new Date(item.timestamp);
                return itemDate > sevenDaysAgo;
            });
            
            this.saveOfflineQueue();
            
            // 更新UI显示待同步项目数量
            this.updateSyncStatus();
            
        } catch (error) {
            console.error('Error loading offline queue:', error);
            this.offlineQueue = [];
        }
    }

    saveOfflineQueue() {
        try {
            localStorage.setItem('offlineQueue', JSON.stringify(this.offlineQueue));
            this.updateSyncStatus();
        } catch (error) {
            console.error('Error saving offline queue:', error);
        }
    }

    updateSyncStatus() {
        const networkStatus = document.getElementById('networkStatus');
        if (networkStatus && this.offlineQueue.length > 0) {
            networkStatus.innerHTML = `
                <i class="fas fa-sync-alt"></i> 
                <span>${this.offlineQueue.length} pending</span>
            `;
            networkStatus.style.backgroundColor = '#FF9800';
        }
    }

    addToQueue(collection, data, action = 'create') {
        const queueItem = {
            id: `local_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            collection: collection,
            data: data,
            action: action,
            timestamp: new Date().toISOString(),
            userId: authManager?.currentUser?.uid,
            userName: authManager?.userData?.name,
            userRole: authManager?.userRole,
            branch: authManager?.userData?.branch || 'main',
            status: 'pending',
            retries: 0
        };

        this.offlineQueue.push(queueItem);
        this.saveOfflineQueue();
        
        // 注册后台同步
        if ('serviceWorker' in navigator && 'SyncManager' in window) {
            navigator.serviceWorker.ready.then(registration => {
                registration.sync.register('sync-offline-data');
            });
        }
        
        // 如果在线，立即尝试同步
        if (navigator.onLine) {
            this.syncOfflineData();
        }
        
        return queueItem.id;
    }

    async syncOfflineData() {
        if (this.isSyncing || this.offlineQueue.length === 0 || !navigator.onLine) {
            return;
        }

        this.isSyncing = true;
        const pendingItems = this.offlineQueue.filter(item => item.status === 'pending');
        
        if (pendingItems.length === 0) {
            this.isSyncing = false;
            return;
        }

        toastr.info(`Syncing ${pendingItems.length} offline records...`);

        const results = {
            success: [],
            failed: []
        };

        // 按时间顺序排序（先处理较早的项目）
        pendingItems.sort((a, b) => new Date(a.timestamp) - new Date(b.timestamp));

        for (const item of pendingItems) {
            // 限制重试次数
            if (item.retries >= 3) {
                results.failed.push({ id: item.id, error: 'Max retries exceeded' });
                continue;
            }

            try {
                let result;
                
                switch(item.action) {
                    case 'create':
                        if (item.collection === 'sales') {
                            result = await this.processOfflineSale(item);
                        } else if (item.collection === 'stock_add') {
                            result = await this.processOfflineStockAdd(item);
                        }
                        break;
                        
                    default:
                        console.warn('Unsupported action:', item.action);
                        result = { success: false, error: 'Unsupported action' };
                }

                if (result.success) {
                    item.status = 'synced';
                    item.synced_at = new Date().toISOString();
                    item.server_id = result.server_id;
                    results.success.push(item.id);
                    
                    // 显示成功通知
                    toastr.success(`${item.collection} synced successfully`);
                } else {
                    item.retries += 1;
                    item.last_error = result.error;
                    results.failed.push({ id: item.id, error: result.error });
                }
                
            } catch (error) {
                console.error('Error syncing item:', item, error);
                item.retries += 1;
                item.last_error = error.message;
                results.failed.push({ id: item.id, error: error.message });
            }
            
            // 短暂延迟，避免过快请求
            await new Promise(resolve => setTimeout(resolve, 100));
        }

        // 保存更新后的队列
        this.saveOfflineQueue();
        this.isSyncing = false;

        // 显示结果摘要
        if (results.success.length > 0) {
            toastr.success(`${results.success.length} records synced successfully!`);
            
            // 刷新相关UI
            if (authManager) {
                authManager.loadDashboardStats();
                authManager.loadRecentActivity();
            }
        }

        if (results.failed.length > 0) {
            console.warn(`${results.failed.length} records failed to sync:`, results.failed);
            
            // 显示失败通知
            if (results.failed.length <= 3) {
                results.failed.forEach(failed => {
                    toastr.warning(`Failed to sync: ${failed.error}`);
                });
            } else {
                toastr.warning(`${results.failed.length} records failed to sync. Will retry.`);
            }
        }
        
        // 更新网络状态显示
        this.updateNetworkStatus();
    }

    async processOfflineSale(item) {
        try {
            const saleData = item.data;
            
            // 1. 验证库存
            const inventoryDoc = await db.collection('inventory').doc('main_standard').get();
            const inventory = inventoryDoc.exists ? inventoryDoc.data() : { total_pieces: 0 };
            
            if ((inventory.total_pieces || 0) < (saleData.pieces_sold || 0)) {
                return { 
                    success: false, 
                    error: `Insufficient inventory. Need ${saleData.pieces_sold} pieces, available: ${inventory.total_pieces}` 
                };
            }
            
            // 2. 使用 FIFO 计算 COGS
            const fifoResult = await this.calculateFIFOCogs(saleData.pieces_sold);
            if (!fifoResult.success) {
                return { success: false, error: fifoResult.error };
            }
            
            // 更新销售数据
            saleData.cogs = fifoResult.cogs;
            saleData.profit = saleData.total_amount - fifoResult.cogs;
            saleData.consumed_layers = fifoResult.consumedLayers;
            
            // 3. 更新库存层
            for (const layer of fifoResult.consumedLayers) {
                await db.collection('stock_layers').doc(layer.layer_id).update({
                    pieces_remaining: firebase.firestore.FieldValue.increment(-layer.pieces_consumed),
                    last_consumed: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
            
            // 4. 更新库存汇总
            await db.collection('inventory').doc('main_standard').update({
                total_pieces: firebase.firestore.FieldValue.increment(-saleData.pieces_sold),
                total_crates: firebase.firestore.FieldValue.increment(-Math.floor(saleData.pieces_sold / (authManager.pricingSettings.pieces_per_crate || 30))),
                last_updated: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            // 5. 更新现金账户
            const cashUpdate = {};
            if (saleData.payment_method === 'cash') {
                cashUpdate.cash_at_hand = firebase.firestore.FieldValue.increment(saleData.total_amount);
            } else {
                cashUpdate.cash_in_wallet = firebase.firestore.FieldValue.increment(saleData.total_amount);
            }
            cashUpdate.total_cash = firebase.firestore.FieldValue.increment(saleData.total_amount);
            cashUpdate.last_updated = firebase.firestore.FieldValue.serverTimestamp();
            
            await db.collection('cash').doc('main').update(cashUpdate);
            
            // 6. 保存销售记录
            const saleRef = await db.collection('sales').doc(saleData.sale_id).set(saleData);
            
            // 7. 记录活动
            await db.collection('activities').add({
                action: 'sale_created_offline_sync',
                details: {
                    sale_id: saleData.sale_id,
                    amount: saleData.total_amount,
                    original_timestamp: saleData.timestamp,
                    sync_timestamp: new Date().toISOString()
                },
                user_id: saleData.user_id,
                user_name: saleData.user_name,
                user_role: saleData.user_role,
                branch: 'main',
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                reference: saleData.sale_id
            });
            
            return { 
                success: true, 
                server_id: saleData.sale_id 
            };
            
        } catch (error) {
            console.error('Error processing offline sale:', error);
            return { success: false, error: error.message };
        }
    }

    async processOfflineStockAdd(item) {
        try {
            const stockData = item.data;
            
            // 1. 创建库存层
            await db.collection('stock_layers').doc(stockData.layer_id).set(stockData);
            
            // 2. 更新库存汇总
            await db.collection('inventory').doc('main_standard').update({
                total_pieces: firebase.firestore.FieldValue.increment(stockData.pieces_added),
                total_crates: firebase.firestore.FieldValue.increment(stockData.crates_added),
                valuation: firebase.firestore.FieldValue.increment(stockData.total_cost),
                last_updated: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            // 3. 更新现金账户（扣除成本）
            await db.collection('cash').doc('main').update({
                cash_at_hand: firebase.firestore.FieldValue.increment(-stockData.total_cost),
                total_cash: firebase.firestore.FieldValue.increment(-stockData.total_cost),
                last_updated: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            // 4. 记录活动
            await db.collection('activities').add({
                action: 'stock_added_offline_sync',
                details: {
                    layer_id: stockData.layer_id,
                    pieces: stockData.pieces_added,
                    cost: stockData.total_cost,
                    original_timestamp: stockData.timestamp,
                    sync_timestamp: new Date().toISOString()
                },
                user_id: stockData.added_by,
                user_name: stockData.added_by_name,
                user_role: stockData.added_by_role,
                branch: 'main',
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                reference: stockData.layer_id
            });
            
            return { 
                success: true, 
                server_id: stockData.layer_id 
            };
            
        } catch (error) {
            console.error('Error processing offline stock add:', error);
            return { success: false, error: error.message };
        }
    }

    async calculateFIFOCogs(piecesNeeded) {
        try {
            // 获取所有活动的库存层，按时间排序 (FIFO)
            const layersSnapshot = await db.collection('stock_layers')
                .where('branch', '==', 'main')
                .where('status', '==', 'active')
                .where('pieces_remaining', '>', 0)
                .orderBy('timestamp', 'asc')
                .get();
            
            if (layersSnapshot.empty) {
                return { success: false, error: 'No stock available' };
            }
            
            let piecesRemaining = piecesNeeded;
            let totalCogs = 0;
            const consumedLayers = [];
            
            for (const doc of layersSnapshot.docs) {
                const layer = doc.data();
                const availablePieces = layer.pieces_remaining;
                
                if (piecesRemaining <= 0) break;
                
                const piecesToConsume = Math.min(availablePieces, piecesRemaining);
                const layerCogs = piecesToConsume * layer.cost_per_piece;
                
                totalCogs += layerCogs;
                piecesRemaining -= piecesToConsume;
                
                consumedLayers.push({
                    layer_id: layer.layer_id,
                    pieces_consumed: piecesToConsume,
                    cost_per_piece: layer.cost_per_piece,
                    layer_cogs: layerCogs
                });
            }
            
            if (piecesRemaining > 0) {
                return { success: false, error: `Insufficient stock. Need ${piecesRemaining} more pieces` };
            }
            
            return {
                success: true,
                cogs: totalCogs,
                consumedLayers: consumedLayers
            };
            
        } catch (error) {
            console.error('Error calculating FIFO COGS:', error);
            return { success: false, error: 'Error calculating cost' };
        }
    }

    getQueueLength() {
        return this.offlineQueue.filter(item => item.status === 'pending').length;
    }

    clearQueue() {
        if (confirm('Clear all pending offline data? This cannot be undone.')) {
            this.offlineQueue = this.offlineQueue.filter(item => item.status === 'synced');
            this.saveOfflineQueue();
            toastr.success('Pending offline data cleared');
            this.updateNetworkStatus();
        }
    }

    showQueueStatus() {
        const pending = this.offlineQueue.filter(item => item.status === 'pending').length;
        const synced = this.offlineQueue.filter(item => item.status === 'synced').length;
        
        const modal = document.getElementById('actionModal');
        const modalBody = document.getElementById('modalBody');
        const modalTitle = document.getElementById('modalTitle');
        
        modalTitle.textContent = 'Offline Sync Status';
        modalBody.innerHTML = `
            <div style="padding: 20px;">
                <div style="display: flex; gap: 20px; margin-bottom: 20px;">
                    <div style="text-align: center;">
                        <div style="font-size: 32px; color: #FF9800; font-weight: bold;">${pending}</div>
                        <div style="font-size: 14px; color: #666;">Pending</div>
                    </div>
                    <div style="text-align: center;">
                        <div style="font-size: 32px; color: #4CAF50; font-weight: bold;">${synced}</div>
                        <div style="font-size: 14px; color: #666;">Synced</div>
                    </div>
                    <div style="text-align: center;">
                        <div style="font-size: 32px; color: #2196F3; font-weight: bold;">${this.offlineQueue.length}</div>
                        <div style="font-size: 14px; color: #666;">Total</div>
                    </div>
                </div>
                
                ${pending > 0 ? `
                    <div style="margin-bottom: 20px;">
                        <button class="btn btn-primary" onclick="offlineSyncManager.syncOfflineData()" style="width: 100%;">
                            <i class="fas fa-sync"></i> Sync Now
                        </button>
                    </div>
                ` : ''}
                
                <div>
                    <button class="btn" onclick="offlineSyncManager.clearQueue()" style="width: 100%;">
                        <i class="fas fa-trash"></i> Clear Pending Data
                    </button>
                </div>
                
                ${this.offlineQueue.length > 0 ? `
                    <div style="margin-top: 20px; max-height: 300px; overflow-y: auto;">
                        <h5>Queue Details</h5>
                        <table style="width: 100%; font-size: 12px;">
                            <thead>
                                <tr style="background: #f5f5f5;">
                                    <th style="padding: 8px;">Time</th>
                                    <th style="padding: 8px;">Action</th>
                                    <th style="padding: 8px;">Status</th>
                                    <th style="padding: 8px;">Retries</th>
                                </tr>
                            </thead>
                            <tbody>
                                ${this.offlineQueue.map(item => `
                                    <tr>
                                        <td style="padding: 8px;">${new Date(item.timestamp).toLocaleTimeString()}</td>
                                        <td style="padding: 8px;">${item.collection}</td>
                                        <td style="padding: 8px;">
                                            <span style="padding: 2px 6px; border-radius: 10px; font-size: 10px; 
                                                  background-color: ${item.status === 'synced' ? '#4CAF50' : '#FF9800'}20; 
                                                  color: ${item.status === 'synced' ? '#4CAF50' : '#FF9800'};">
                                                ${item.status}
                                            </span>
                                        </td>
                                        <td style="padding: 8px;">${item.retries || 0}</td>
                                    </tr>
                                `).join('')}
                            </tbody>
                        </table>
                    </div>
                ` : ''}
            </div>
        `;
        
        modal.classList.add('active');
    }

    updateNetworkStatus() {
        const networkStatus = document.getElementById('networkStatus');
        if (!networkStatus) return;
        
        if (navigator.onLine) {
            const pending = this.getQueueLength();
            if (pending > 0) {
                networkStatus.className = 'network-status';
                networkStatus.style.backgroundColor = '#FF9800';
                networkStatus.innerHTML = `<i class="fas fa-sync-alt"></i> <span>${pending} pending</span>`;
            } else {
                networkStatus.className = 'network-status online';
                networkStatus.innerHTML = '<i class="fas fa-wifi"></i> <span>Online</span>';
            }
        } else {
            networkStatus.className = 'network-status offline';
            networkStatus.innerHTML = '<i class="fas fa-wifi-slash"></i> <span>Offline</span>';
        }
    }
}

// 初始化离线同步管理器
const offlineSyncManager = new OfflineSyncManager();