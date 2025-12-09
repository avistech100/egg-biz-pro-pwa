class DatabaseManager {
    constructor() {
        this.db = firebase.firestore();
        this.initCollections();
    }

    initCollections() {
        // Define collections structure
        this.collections = {
            users: {
                fields: ['name', 'email', 'role', 'branch', 'createdAt', 'active', 'lastLogin']
            },
            inventory: {
                fields: ['eggType', 'eggName', 'crates', 'pieces', 'pricePerCrate', 'branch', 'lastUpdated']
            },
            sales: {
                fields: ['customerId', 'saleType', 'quantity', 'price', 'totalAmount', 
                        'paymentMethod', 'dueDate', 'userId', 'userName', 'branch', 'timestamp']
            },
            customers: {
                fields: ['name', 'phone', 'email', 'address', 'totalPurchases', 
                        'totalSpent', 'currentDebt', 'lastPurchase', 'branch', 'createdAt']
            },
            debts: {
                fields: ['customerId', 'customerName', 'amount', 'dueDate', 'status', 'branch', 'createdAt']
            },
            expenses: {
                fields: ['type', 'amount', 'description', 'paymentMethod', 'branch', 'userId', 'userName', 'timestamp']
            },
            cash: {
                fields: ['cashAtHand', 'cashInAccount', 'branch', 'lastUpdated', 'lastReconciled']
            },
            cash_transactions: {
                fields: ['type', 'amount', 'description', 'paymentMethod', 'branch', 
                        'userId', 'userName', 'timestamp', 'beforeCashAtHand', 'beforeCashInAccount']
            },
            purchases: {
                fields: ['eggType', 'crates', 'purchasePrice', 'sellingPrice', 'totalCost', 
                        'paymentMethod', 'supplier', 'branch', 'userId', 'userName', 'timestamp']
            },
            activities: {
                fields: ['userId', 'userName', 'action', 'details', 'branch', 'timestamp']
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
            if (navigator.onLine && authManager) {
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
    async updateStock(eggType, cratesChange, piecesChange = 0, branch = null) {
        try {
            const targetBranch = branch || (authManager.userData.branch || 'main');
            
            const inventoryRef = this.db.collection('inventory')
                .where('eggType', '==', eggType)
                .where('branch', '==', targetBranch)
                .limit(1);
            
            const snapshot = await inventoryRef.get();
            
            if (snapshot.empty) {
                // Create new inventory record
                return await this.addDocument('inventory', {
                    eggType: eggType,
                    eggName: this.getEggTypeName(eggType),
                    crates: cratesChange,
                    pieces: piecesChange,
                    pricePerCrate: 300,
                    branch: targetBranch,
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                });
            } else {
                const doc = snapshot.docs[0];
                const currentData = doc.data();
                
                const updateData = {
                    crates: (currentData.crates || 0) + cratesChange,
                    pieces: (currentData.pieces || 0) + piecesChange,
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                };
                
                // Handle piece overflow
                if (updateData.pieces >= 30) {
                    updateData.crates += Math.floor(updateData.pieces / 30);
                    updateData.pieces = updateData.pieces % 30;
                }
                
                // Handle negative pieces
                if (updateData.pieces < 0) {
                    updateData.crates -= 1;
                    updateData.pieces = 30 + updateData.pieces;
                }
                
                await doc.ref.update(updateData);
                return { success: true };
            }
        } catch (error) {
            console.error('Error updating stock:', error);
            return { success: false, error: error.message };
        }
    }

    getEggTypeName(eggType) {
        const names = {
            standard: 'Standard Grade A',
            premium: 'Premium Grade AA',
            organic: 'Organic Free-range',
            quail: 'Quail Eggs'
        };
        return names[eggType] || eggType;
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

    // Sales specific methods
    async getDailySales(date = null) {
        try {
            const targetDate = date ? new Date(date) : new Date();
            targetDate.setHours(0, 0, 0, 0);
            
            const endDate = new Date(targetDate);
            endDate.setHours(23, 59, 59, 999);
            
            const sales = await this.db.collection('sales')
                .where('timestamp', '>=', targetDate)
                .where('timestamp', '<=', endDate)
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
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
                case 'custom':
                    reportData = await this.generateCustomReport(startDate, endDate);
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
        const cash = await this.getCashBalance();
        
        return {
            date: date,
            totalSales: sales.data?.total || 0,
            totalExpenses: expenses.data?.total || 0,
            netProfit: (sales.data?.total || 0) - (expenses.data?.total || 0),
            salesCount: sales.data?.count || 0,
            expensesCount: expenses.data?.count || 0,
            cashAtHand: cash.data?.cashAtHand || 0,
            cashInAccount: cash.data?.cashInAccount || 0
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
            const exportData = {};
            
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

    // Initialize database (first-time setup)
    async initializeDatabase() {
        try {
            console.log('Initializing database...');
            
            // Create admin user if not exists
            const adminEmail = 'admin@eggbiz.com';
            const adminUsers = await this.db.collection('users')
                .where('email', '==', adminEmail)
                .get();
            
            if (adminUsers.empty) {
                // Note: User creation in Firebase Auth should be done separately
                // This just creates the Firestore document
                console.log('Admin user will need to be created in Firebase Auth');
            }
            
            // Initialize cash for all branches
            const branches = ['main'];
            for (const branch of branches) {
                const cashRef = this.db.collection('cash').doc(branch);
                const cashDoc = await cashRef.get();
                
                if (!cashDoc.exists) {
                    await cashRef.set({
                        cashAtHand: 0,
                        cashInAccount: 0,
                        branch: branch,
                        lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                    });
                }
            }
            
            // Initialize default inventory items
            const defaultInventory = [
                {
                    eggType: 'standard',
                    eggName: 'Standard Grade A',
                    crates: 100,
                    pieces: 0,
                    pricePerCrate: 300,
                    branch: 'main',
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                },
                {
                    eggType: 'premium',
                    eggName: 'Premium Grade AA',
                    crates: 50,
                    pieces: 0,
                    pricePerCrate: 350,
                    branch: 'main',
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                },
                {
                    eggType: 'organic',
                    eggName: 'Organic Free-range',
                    crates: 30,
                    pieces: 0,
                    pricePerCrate: 400,
                    branch: 'main',
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                }
            ];
            
            for (const item of defaultInventory) {
                const existing = await this.db.collection('inventory')
                    .where('eggType', '==', item.eggType)
                    .where('branch', '==', 'main')
                    .get();
                
                if (existing.empty) {
                    await this.db.collection('inventory').add(item);
                }
            }
            
            console.log('Database initialization completed');
            return { success: true };
            
        } catch (error) {
            console.error('Error initializing database:', error);
            return { success: false, error: error.message };
        }
    }
}

// Initialize Database Manager
dbManager = new DatabaseManager();

// Initialize database on first load
if (authManager && authManager.userRole === 'admin') {
    dbManager.initializeDatabase().then(result => {
        if (result.success) {
            console.log('Database ready');
        }
    });
}