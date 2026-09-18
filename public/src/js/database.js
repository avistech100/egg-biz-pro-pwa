class DatabaseManager {
    constructor() {
        this.db = firebase.firestore();
        this.initCollections();
    }

    initCollections() {
        // Updated collections structure to match the new code
        this.collections = {
            users: {
                fields: ['name', 'email', 'role', 'branch', 'createdAt', 'active', 'lastLogin', 'createdBy', 'createdByName']
            },
            inventory: {
                fields: ['crates', 'pieces', 'pricePerCrate', 'branch', 'lastUpdated', 'lastPriceUpdate']
            },
            sales: {
                fields: ['customerName', 'saleType', 'quantity', 'price', 'totalAmount', 
                        'paymentMethod', 'dueDate', 'userId', 'userName', 'branch', 'timestamp']
            },
            expenses: {
                fields: ['type', 'amount', 'description', 'paymentMethod', 'reference', 
                        'branch', 'userId', 'userName', 'timestamp']
            },
            cash: {
                fields: ['cashAtHand', 'cashInAccount', 'branch', 'lastUpdated', 'lastReconciled']
            },
            cash_transactions: {
                fields: ['type', 'amount', 'description', 'paymentMethod', 'reference', 'expenseType',
                        'from', 'to', 'supplier', 'saleId',
                        'branch', 'userId', 'userName', 'timestamp', 
                        'beforeCashAtHand', 'beforeCashInAccount',
                        'afterCashAtHand', 'afterCashInAccount']
            },
            stock_movements: {
                fields: ['crates', 'pieces', 'source', 'costPrice', 'supplierDetails', 'notes',
                        'movementType', 'totalCost', 'branch', 'userId', 'userName', 'timestamp']
            },
            price_changes: {
                fields: ['oldPrice', 'newPrice', 'priceChange', 'percentageChange', 'reason',
                        'effectiveDate', 'notes', 'branch', 'userId', 'userName', 'timestamp']
            },
            cash_reconciliations: {
                fields: ['previousCashAtHand', 'previousCashInAccount', 'actualCashAtHand', 
                        'actualCashInAccount', 'handDifference', 'accountDifference', 'notes',
                        'reconciledBy', 'reconciledByName', 'branch', 'timestamp']
            },
            activities: {
                fields: ['userId', 'userName', 'action', 'details', 'userEmail', 'ip',
                        'branch', 'timestamp']
            },
            alerts: {
                fields: ['type', 'message', 'branch', 'priority', 'acknowledged', 'createdAt']
            },
            settings: {
                fields: ['businessName', 'defaultBranch', 'lowStockThreshold', 'autoBackup',
                        'updatedAt', 'updatedBy', 'updatedByName']
            }
        };
    }

    async addDocument(collection, data) {
        try {
            // Add timestamp if not present
            if (!data.timestamp) {
                data.timestamp = firebase.firestore.FieldValue.serverTimestamp();
            }
            
            // Add branch if not present
            if (!data.branch && authManager && authManager.userData) {
                data.branch = authManager.userData.branch || 'main';
            }
            
            // Add user info if not present
            if (!data.userId && authManager && authManager.currentUser) {
                data.userId = authManager.currentUser.uid;
                data.userName = authManager.userData.name;
            }
            
            const docRef = await this.db.collection(collection).add(data);
            return { success: true, id: docRef.id };
        } catch (error) {
            console.error(`Error adding to ${collection}:`, error);
            
            // Store in offline queue
            if (!navigator.onLine && offlineSyncManager) {
                offlineSyncManager.addToQueue(collection, data, 'create');
                return { success: false, offline: true, error: error.message };
            }
            
            return { success: false, error: error.message };
        }
    }

    async updateDocument(collection, docId, data) {
        try {
            await this.db.collection(collection).doc(docId).update(data);
            return { success: true };
        } catch (error) {
            console.error(`Error updating ${collection}/${docId}:`, error);
            
            // Store in offline queue for update
            if (!navigator.onLine && offlineSyncManager) {
                offlineSyncManager.addToQueue(collection, { id: docId, ...data }, 'update');
                return { success: false, offline: true, error: error.message };
            }
            
            return { success: false, error: error.message };
        }
    }

    async deleteDocument(collection, docId) {
        try {
            await this.db.collection(collection).doc(docId).delete();
            return { success: true };
        } catch (error) {
            console.error(`Error deleting ${collection}/${docId}:`, error);
            
            // Store in offline queue for delete
            if (!navigator.onLine && offlineSyncManager) {
                offlineSyncManager.addToQueue(collection, { id: docId }, 'delete');
                return { success: false, offline: true, error: error.message };
            }
            
            return { success: false, error: error.message };
        }
    }

    async getDocument(collection, docId) {
        try {
            const doc = await this.db.collection(collection).doc(docId).get();
            if (doc.exists) {
                return { success: true, data: doc.data() };
            } else {
                return { success: false, error: 'Document not found' };
            }
        } catch (error) {
            console.error(`Error getting ${collection}/${docId}:`, error);
            return { success: false, error: error.message };
        }
    }

    async queryCollection(collection, conditions = [], orderBy = null, limit = null) {
        try {
            let query = this.db.collection(collection);
            
            // Apply conditions
            conditions.forEach(condition => {
                query = query.where(condition.field, condition.operator, condition.value);
            });
            
            // Apply ordering
            if (orderBy) {
                query = query.orderBy(orderBy.field, orderBy.direction || 'asc');
            }
            
            // Apply limit
            if (limit) {
                query = query.limit(limit);
            }
            
            const snapshot = await query.get();
            const results = [];
            
            snapshot.forEach(doc => {
                results.push({
                    id: doc.id,
                    ...doc.data()
                });
            });
            
            return { success: true, data: results };
        } catch (error) {
            console.error(`Error querying ${collection}:`, error);
            return { success: false, error: error.message };
        }
    }

    // Inventory specific methods (updated for single egg type)
    async updateStock(cratesChange, piecesChange = 0, branch = null) {
        try {
            const targetBranch = branch || (authManager.userData.branch || 'main');
            
            const inventoryRef = this.db.collection('inventory')
                .where('branch', '==', targetBranch)
                .limit(1);
            
            const snapshot = await inventoryRef.get();
            
            if (snapshot.empty) {
                // Create new inventory record with default price
                return await this.addDocument('inventory', {
                    crates: cratesChange,
                    pieces: piecesChange,
                    pricePerCrate: 3000, // Default price in Naira
                    branch: targetBranch,
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                });
            } else {
                const doc = snapshot.docs[0];
                const currentData = doc.data();
                
                let newCrates = (currentData.crates || 0) + cratesChange;
                let newPieces = (currentData.pieces || 0) + piecesChange;
                
                // Handle piece overflow (30 pieces = 1 crate)
                if (newPieces >= 30) {
                    newCrates += Math.floor(newPieces / 30);
                    newPieces = newPieces % 30;
                }
                
                // Handle negative pieces
                if (newPieces < 0) {
                    const cratesToReduce = Math.ceil(Math.abs(newPieces) / 30);
                    newCrates -= cratesToReduce;
                    newPieces = (cratesToReduce * 30) + newPieces;
                }
                
                const updateData = {
                    crates: newCrates,
                    pieces: newPieces,
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                };
                
                await doc.ref.update(updateData);
                return { success: true };
            }
        } catch (error) {
            console.error('Error updating stock:', error);
            return { success: false, error: error.message };
        }
    }

    // Cash specific methods
    async getCashBalance(branch = null) {
        try {
            const targetBranch = branch || (authManager.userData.branch || 'main');
            const cashDoc = await this.db.collection('cash').doc(targetBranch).get();
            
            if (cashDoc.exists) {
                const data = cashDoc.data();
                return { 
                    success: true, 
                    data: {
                        cashAtHand: data.cashAtHand || 0,
                        cashInAccount: data.cashInAccount || 0,
                        totalCash: (data.cashAtHand || 0) + (data.cashInAccount || 0),
                        lastUpdated: data.lastUpdated
                    }
                };
            } else {
                // Initialize cash record
                await this.db.collection('cash').doc(targetBranch).set({
                    cashAtHand: 0,
                    cashInAccount: 0,
                    branch: targetBranch,
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                });
                
                return { 
                    success: true, 
                    data: {
                        cashAtHand: 0,
                        cashInAccount: 0,
                        totalCash: 0,
                        lastUpdated: null
                    }
                };
            }
        } catch (error) {
            console.error('Error getting cash balance:', error);
            return { success: false, error: error.message };
        }
    }

    // Sales specific methods (updated for new sales structure)
    async getDailySales(date = null, userId = null) {
        try {
            const targetDate = date ? new Date(date) : new Date();
            targetDate.setHours(0, 0, 0, 0);
            
            const endDate = new Date(targetDate);
            endDate.setHours(23, 59, 59, 999);
            
            let query = this.db.collection('sales')
                .where('timestamp', '>=', targetDate)
                .where('timestamp', '<=', endDate)
                .where('branch', '==', authManager.userData.branch || 'main');
            
            // Filter by user if specified
            if (userId) {
                query = query.where('userId', '==', userId);
            }
            
            const sales = await query.get();
            
            let total = 0;
            let cashSales = 0;
            let bankSales = 0;
            let creditSales = 0;
            const salesData = [];
            
            sales.forEach(doc => {
                const data = doc.data();
                total += data.totalAmount || 0;
                
                switch(data.paymentMethod) {
                    case 'cash':
                        cashSales += data.totalAmount || 0;
                        break;
                    case 'bank_transfer':
                        bankSales += data.totalAmount || 0;
                        break;
                    case 'credit':
                        creditSales += data.totalAmount || 0;
                        break;
                }
                
                salesData.push({
                    id: doc.id,
                    ...data
                });
            });
            
            return { 
                success: true, 
                data: {
                    total: total,
                    cashSales: cashSales,
                    bankSales: bankSales,
                    creditSales: creditSales,
                    sales: salesData,
                    count: salesData.length
                }
            };
        } catch (error) {
            console.error('Error getting daily sales:', error);
            return { success: false, error: error.message };
        }
    }

    // Report generation methods
    async generateReport(type, startDate, endDate, userId = null) {
        try {
            let reportData = {};
            
            switch(type) {
                case 'daily':
                    reportData = await this.generateDailyReport(startDate, userId);
                    break;
                case 'weekly':
                    reportData = await this.generateWeeklyReport(startDate, userId);
                    break;
                case 'monthly':
                    reportData = await this.generateMonthlyReport(startDate, userId);
                    break;
                case 'custom':
                    reportData = await this.generateCustomReport(startDate, endDate, userId);
                    break;
                default:
                    throw new Error('Invalid report type');
            }
            
            return { success: true, data: reportData };
        } catch (error) {
            console.error('Error generating report:', error);
            return { success: false, error: error.message };
        }
    }

    async generateDailyReport(date, userId = null) {
        const sales = await this.getDailySales(date, userId);
        const expenses = await this.getDailyExpenses(date);
        const cash = await this.getCashBalance();
        
        return {
            date: date,
            totalSales: sales.data?.total || 0,
            cashSales: sales.data?.cashSales || 0,
            bankSales: sales.data?.bankSales || 0,
            creditSales: sales.data?.creditSales || 0,
            totalExpenses: expenses.data?.total || 0,
            netProfit: (sales.data?.total || 0) - (expenses.data?.total || 0),
            salesCount: sales.data?.count || 0,
            expensesCount: expenses.data?.count || 0,
            cashAtHand: cash.data?.cashAtHand || 0,
            cashInAccount: cash.data?.cashInAccount || 0,
            totalCash: cash.data?.totalCash || 0
        };
    }

    async getDailyExpenses(date) {
        try {
            const targetDate = date ? new Date(date) : new Date();
            targetDate.setHours(0, 0, 0, 0);
            
            const endDate = new Date(targetDate);
            endDate.setHours(23, 59, 59, 999);
            
            const expenses = await this.db.collection('expenses')
                .where('timestamp', '>=', targetDate)
                .where('timestamp', '<=', endDate)
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            let total = 0;
            const expensesData = [];
            
            expenses.forEach(doc => {
                const data = doc.data();
                total += data.amount || 0;
                expensesData.push({
                    id: doc.id,
                    ...data
                });
            });
            
            return { success: true, total: total, expenses: expensesData, count: expensesData.length };
        } catch (error) {
            console.error('Error getting daily expenses:', error);
            return { success: false, error: error.message };
        }
    }

    // Backup methods
    async exportData(format = 'json', collections = null) {
        try {
            const targetCollections = collections || Object.keys(this.collections);
            const exportData = {
                timestamp: new Date().toISOString(),
                branch: authManager.userData.branch || 'main',
                exportedBy: authManager.userData.name
            };
            
            for (const collection of targetCollections) {
                const snapshot = await this.db.collection(collection)
                    .where('branch', '==', authManager.userData.branch || 'main')
                    .get();
                
                exportData[collection] = [];
                snapshot.forEach(doc => {
                    exportData[collection].push({
                        id: doc.id,
                        ...doc.data()
                    });
                });
            }
            
            if (format === 'csv') {
                return this.convertToCSV(exportData);
            }
            
            return { success: true, data: exportData };
        } catch (error) {
            console.error('Error exporting data:', error);
            return { success: false, error: error.message };
        }
    }

    convertToCSV(data) {
        let csv = `Egg Business Pro Backup\n`;
        csv += `Date: ${new Date().toLocaleString()}\n`;
        csv += `Branch: ${data.branch}\n`;
        csv += `Exported By: ${data.exportedBy}\n\n`;
        
        for (const [collection, items] of Object.entries(data)) {
            if (collection === 'timestamp' || collection === 'branch' || collection === 'exportedBy') {
                continue;
            }
            
            csv += `${collection.toUpperCase()}\n`;
            csv += '='.repeat(50) + '\n';
            
            if (items.length > 0) {
                // Headers
                const headers = Object.keys(items[0]);
                csv += headers.join(',') + '\n';
                
                // Rows
                items.forEach(item => {
                    const row = headers.map(header => {
                        let value = item[header];
                        if (value === null || value === undefined) {
                            value = '';
                        } else if (typeof value === 'object') {
                            value = JSON.stringify(value);
                        }
                        return `"${value}"`;
                    });
                    csv += row.join(',') + '\n';
                });
            } else {
                csv += 'No data\n';
            }
            
            csv += '\n';
        }
        
        return csv;
    }

    // Initialize database (first-time setup)
    async initializeDatabase() {
        try {
            console.log('Initializing database...');
            
            // Check if admin user exists in Firestore
            const adminUsers = await this.db.collection('users')
                .where('role', '==', 'admin')
                .get();
            
            if (adminUsers.empty) {
                console.log('No admin user found in Firestore.');
                console.log('Please create admin user manually in Firebase Console:');
                console.log('1. Go to Firebase Console > Authentication');
                console.log('2. Create user with email: admin@eggbiz.com');
                console.log('3. Then create corresponding Firestore document');
            }
            
            // Initialize cash for main branch
            const cashRef = this.db.collection('cash').doc('main');
            const cashDoc = await cashRef.get();
            
            if (!cashDoc.exists) {
                await cashRef.set({
                    cashAtHand: 10000,
                    cashInAccount: 50000,
                    branch: 'main',
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
                    lastReconciled: firebase.firestore.FieldValue.serverTimestamp()
                });
                console.log('Cash initialized for main branch');
            }
            
            // Initialize inventory for main branch (single egg type)
            const inventoryRef = this.db.collection('inventory')
                .where('branch', '==', 'main')
                .limit(1);
            
            const inventorySnapshot = await inventoryRef.get();
            
            if (inventorySnapshot.empty) {
                await this.db.collection('inventory').add({
                    crates: 100,
                    pieces: 0,
                    pricePerCrate: 3000, // Default price in Naira
                    branch: 'main',
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                });
                console.log('Inventory initialized for main branch');
            }
            
            // Initialize settings
            const settingsRef = this.db.collection('settings').doc('general');
            const settingsDoc = await settingsRef.get();
            
            if (!settingsDoc.exists) {
                await settingsRef.set({
                    businessName: 'Egg Business Pro',
                    defaultBranch: 'main',
                    lowStockThreshold: 10,
                    autoBackup: false,
                    createdAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                console.log('Settings initialized');
            }
            
            console.log('✅ Database initialization completed successfully!');
            return { success: true };
            
        } catch (error) {
            console.error('❌ Error initializing database:', error);
            return { success: false, error: error.message };
        }
    }

    // Helper methods for the new structure
    async getTeamSales(managerId) {
        try {
            // Get sales people under this manager
            const teamMembers = await this.db.collection('users')
                .where('createdBy', '==', managerId)
                .where('role', '==', 'sales')
                .get();
            
            const teamUserIds = [managerId];
            teamMembers.forEach(doc => {
                teamUserIds.push(doc.id);
            });
            
            // Get sales for the team
            const sales = await this.db.collection('sales')
                .where('userId', 'in', teamUserIds)
                .where('branch', '==', authManager.userData.branch || 'main')
                .orderBy('timestamp', 'desc')
                .get();
            
            const salesData = [];
            sales.forEach(doc => {
                salesData.push({
                    id: doc.id,
                    ...doc.data()
                });
            });
            
            return { success: true, data: salesData };
        } catch (error) {
            console.error('Error getting team sales:', error);
            return { success: false, error: error.message };
        }
    }

    async getInventoryValue() {
        try {
            const snapshot = await this.db.collection('inventory')
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            let totalValue = 0;
            let totalCrates = 0;
            let totalPieces = 0;
            
            snapshot.forEach(doc => {
                const data = doc.data();
                totalCrates += data.crates || 0;
                totalPieces += data.pieces || 0;
                totalValue += (data.crates || 0) * (data.pricePerCrate || 3000);
            });
            
            const totalEggs = (totalCrates * 30) + totalPieces;
            
            return {
                success: true,
                data: {
                    totalValue: totalValue,
                    totalCrates: totalCrates,
                    totalPieces: totalPieces,
                    totalEggs: totalEggs
                }
            };
        } catch (error) {
            console.error('Error getting inventory value:', error);
            return { success: false, error: error.message };
        }
    }
}

// Initialize Database Manager
dbManager = new DatabaseManager();

// Initialize database on first load
window.addEventListener('load', () => {
    // Initialize after a short delay to ensure Firebase is loaded
    setTimeout(async () => {
        if (authManager && authManager.userRole === 'admin') {
            const result = await dbManager.initializeDatabase();
            if (result.success) {
                console.log('Database ready');
            } else {
                console.warn('Database initialization warning:', result.error);
            }
        }
    }, 1000);
});