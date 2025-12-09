class DatabaseManager {
    constructor() {
        this.db = firebase.firestore();
        this.initCollections();
    }

    initCollections() {
        // Define collections structure
        this.collections = {
            users: {
                fields: ['name', 'email', 'role', 'branch', 'createdAt', 'active']
            },
            inventory: {
                fields: ['eggType', 'crates', 'pieces', 'branch', 'lastUpdated', 'pricePerCrate']
            },
            sales: {
                fields: ['customerId', 'saleType', 'quantity', 'price', 'totalAmount', 
                        'paymentMethod', 'dueDate', 'userId', 'userName', 'branch', 'timestamp']
            },
            customers: {
                fields: ['name', 'phone', 'email', 'address', 'totalPurchases', 
                        'currentDebt', 'lastPurchase', 'branch', 'createdAt']
            },
            debts: {
                fields: ['customerId', 'amount', 'dueDate', 'status', 'branch', 'createdAt']
            },
            expenses: {
                fields: ['type', 'amount', 'description', 'branch', 'userId', 'timestamp']
            },
            activities: {
                fields: ['userId', 'action', 'details', 'branch', 'timestamp']
            },
            alerts: {
                fields: ['type', 'message', 'branch', 'priority', 'acknowledged', 'createdAt']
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
            if (!data.branch && authManager.userData) {
                data.branch = authManager.userData.branch || 'main';
            }
            
            // Add user info if not present
            if (!data.userId && authManager.currentUser) {
                data.userId = authManager.currentUser.uid;
                data.userName = authManager.userData.name;
            }
            
            const docRef = await this.db.collection(collection).add(data);
            return { success: true, id: docRef.id };
        } catch (error) {
            console.error(`Error adding to ${collection}:`, error);
            
            // Store in offline queue
            if (navigator.onLine) {
                authManager.addToOfflineQueue(collection, data);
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
            return { success: false, error: error.message };
        }
    }

    async deleteDocument(collection, docId) {
        try {
            await this.db.collection(collection).doc(docId).delete();
            return { success: true };
        } catch (error) {
            console.error(`Error deleting ${collection}/${docId}:`, error);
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

    // Inventory specific methods
    async updateStock(eggType, cratesChange, piecesChange = 0) {
        try {
            const inventoryRef = this.db.collection('inventory')
                .where('eggType', '==', eggType)
                .where('branch', '==', authManager.userData.branch || 'main')
                .limit(1);
            
            const snapshot = await inventoryRef.get();
            
            if (snapshot.empty) {
                // Create new inventory record
                await this.db.collection('inventory').add({
                    eggType: eggType,
                    crates: cratesChange,
                    pieces: piecesChange,
                    branch: authManager.userData.branch || 'main',
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp(),
                    pricePerCrate: 300 // Default price
                });
            } else {
                const doc = snapshot.docs[0];
                const currentData = doc.data();
                
                await doc.ref.update({
                    crates: currentData.crates + cratesChange,
                    pieces: currentData.pieces + piecesChange,
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
            
            return { success: true };
        } catch (error) {
            console.error('Error updating stock:', error);
            return { success: false, error: error.message };
        }
    }

    // Sales specific methods
    async getDailySales(date) {
        try {
            const startOfDay = new Date(date);
            startOfDay.setHours(0, 0, 0, 0);
            
            const endOfDay = new Date(date);
            endOfDay.setHours(23, 59, 59, 999);
            
            const sales = await this.db.collection('sales')
                .where('timestamp', '>=', startOfDay)
                .where('timestamp', '<=', endOfDay)
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            let total = 0;
            const salesData = [];
            
            sales.forEach(doc => {
                const data = doc.data();
                total += data.totalAmount || 0;
                salesData.push({
                    id: doc.id,
                    ...data
                });
            });
            
            return { success: true, total: total, sales: salesData };
        } catch (error) {
            console.error('Error getting daily sales:', error);
            return { success: false, error: error.message };
        }
    }

    // Report generation
    async generateReport(type, startDate, endDate) {
        try {
            let reportData = {};
            
            switch(type) {
                case 'daily':
                    reportData = await this.generateDailyReport(startDate);
                    break;
                case 'weekly':
                    reportData = await this.generateWeeklyReport(startDate);
                    break;
                case 'monthly':
                    reportData = await this.generateMonthlyReport(startDate);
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

    async generateDailyReport(date) {
        const sales = await this.getDailySales(date);
        const expenses = await this.getDailyExpenses(date);
        
        return {
            date: date,
            totalSales: sales.total || 0,
            totalExpenses: expenses.total || 0,
            netProfit: (sales.total || 0) - (expenses.total || 0),
            salesCount: sales.sales?.length || 0,
            expensesCount: expenses.expenses?.length || 0
        };
    }

    async getDailyExpenses(date) {
        try {
            const startOfDay = new Date(date);
            startOfDay.setHours(0, 0, 0, 0);
            
            const endOfDay = new Date(date);
            endOfDay.setHours(23, 59, 59, 999);
            
            const expenses = await this.db.collection('expenses')
                .where('timestamp', '>=', startOfDay)
                .where('timestamp', '<=', endOfDay)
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
            
            return { success: true, total: total, expenses: expensesData };
        } catch (error) {
            console.error('Error getting daily expenses:', error);
            return { success: false, error: error.message };
        }
    }

    // Backup methods
    async exportData(format = 'json') {
        try {
            const collections = Object.keys(this.collections);
            const exportData = {};
            
            for (const collection of collections) {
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
        let csv = '';
        
        for (const [collection, items] of Object.entries(data)) {
            csv += `\n${collection.toUpperCase()}\n`;
            
            if (items.length > 0) {
                // Headers
                const headers = Object.keys(items[0]);
                csv += headers.join(',') + '\n';
                
                // Rows
                items.forEach(item => {
                    const row = headers.map(header => {
                        let value = item[header];
                        if (typeof value === 'object') {
                            value = JSON.stringify(value);
                        }
                        return `"${value}"`;
                    });
                    csv += row.join(',') + '\n';
                });
            }
            
            csv += '\n';
        }
        
        return csv;
    }
}

// Initialize Database Manager
const dbManager = new DatabaseManager();