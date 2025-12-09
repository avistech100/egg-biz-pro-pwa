class AuthManager {
    constructor() {
        this.currentUser = null;
        this.userRole = null;
        this.userData = null;
        this.initAuthListeners();
    }

    initAuthListeners() {
        auth.onAuthStateChanged(async (user) => {
            if (user) {
                this.currentUser = user;
                await this.loadUserData(user.uid);
                this.showApp();
            } else {
                this.showAuth();
            }
        });
    }

    async loadUserData(uid) {
        try {
            const doc = await db.collection('users').doc(uid).get();
            if (doc.exists) {
                this.userData = doc.data();
                this.userRole = this.userData.role;
                this.updateUIWithUserData();
            }
        } catch (error) {
            console.error('Error loading user data:', error);
        }
    }

    async login(email, password) {
        try {
            const userCredential = await auth.signInWithEmailAndPassword(email, password);
            return { success: true, user: userCredential.user };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    async register(name, email, password, role, branch = 'main') {
        try {
            // Create user in Firebase Auth
            const userCredential = await auth.createUserWithEmailAndPassword(email, password);
            const user = userCredential.user;
            
            // Create user document in Firestore
            await db.collection('users').doc(user.uid).set({
                name: name,
                email: email,
                role: role,
                branch: branch,
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                active: true,
                lastLogin: firebase.firestore.FieldValue.serverTimestamp()
            });

            // Create user-specific collections
            await this.setupUserCollections(user.uid, role, branch);
            
            return { success: true, user: user };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    async setupUserCollections(uid, role, branch) {
        const batch = db.batch();
        
        // Create user settings
        const settingsRef = db.collection('userSettings').doc(uid);
        batch.set(settingsRef, {
            theme: 'light',
            notifications: true,
            language: 'en',
            createdAt: firebase.firestore.FieldValue.serverTimestamp()
        });

        // Create user activity log
        const activityRef = db.collection('activities').doc();
        batch.set(activityRef, {
            userId: uid,
            action: 'account_created',
            timestamp: firebase.firestore.FieldValue.serverTimestamp(),
            details: { role, branch }
        });

        await batch.commit();
    }

    async logout() {
        try {
            // Log activity
            if (this.currentUser) {
                await db.collection('activities').add({
                    userId: this.currentUser.uid,
                    action: 'logout',
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
            
            await auth.signOut();
            this.currentUser = null;
            this.userRole = null;
            this.userData = null;
            return { success: true };
        } catch (error) {
            return { success: false, error: error.message };
        }
    }

    updateUIWithUserData() {
        if (this.userData) {
            document.getElementById('currentUser').textContent = this.userData.name;
            document.getElementById('sidebarUserName').textContent = this.userData.name;
            document.getElementById('sidebarUserRole').textContent = this.userRole.toUpperCase();
            document.getElementById('sidebarUserBranch').textContent = `Branch: ${this.userData.branch || 'Main'}`;
            
            // Update page header with motivational quote
            const quotes = [
                "Crack into profits!",
                "Fresh sales daily!",
                "Every egg counts!",
                "Hatching success!",
                "Your eggs-cellent day starts here!"
            ];
            const randomQuote = quotes[Math.floor(Math.random() * quotes.length)];
            document.getElementById('pageHeader').innerHTML = `${randomQuote}`;
        }
    }

    showApp() {
        document.getElementById('authContainer').style.display = 'none';
        document.getElementById('appContainer').style.display = 'block';
        this.loadNavigation();
        this.loadDashboard();
    }

    showAuth() {
        document.getElementById('authContainer').style.display = 'flex';
        document.getElementById('appContainer').style.display = 'none';
    }

    loadNavigation() {
        const navMenu = document.getElementById('navMenu');
        navMenu.innerHTML = '';
        
        const navItems = this.getNavigationItems();
        
        navItems.forEach(item => {
            const li = document.createElement('li');
            li.className = 'nav-item';
            
            const a = document.createElement('a');
            a.href = '#';
            a.className = 'nav-link';
            a.innerHTML = `<i class="${item.icon}"></i> ${item.text}`;
            a.onclick = () => this.loadModule(item.module);
            
            li.appendChild(a);
            navMenu.appendChild(li);
        });
    }

    getNavigationItems() {
        const commonItems = [
            { icon: 'fas fa-home', text: 'Dashboard', module: 'dashboard', roles: ['admin', 'manager', 'sales'] },
            { icon: 'fas fa-shopping-cart', text: 'Sales', module: 'sales', roles: ['admin', 'manager', 'sales'] },
            { icon: 'fas fa-users', text: 'Customers', module: 'customers', roles: ['admin', 'manager', 'sales'] },
            { icon: 'fas fa-box', text: 'Inventory', module: 'inventory', roles: ['admin', 'manager'] },
            { icon: 'fas fa-chart-line', text: 'Reports', module: 'reports', roles: ['admin', 'manager'] },
            { icon: 'fas fa-file-invoice-dollar', text: 'Debts', module: 'debts', roles: ['admin', 'manager', 'sales'] }
        ];

        if (this.userRole === 'admin') {
            commonItems.push(
                { icon: 'fas fa-user-cog', text: 'User Management', module: 'users', roles: ['admin'] },
                { icon: 'fas fa-truck', text: 'Suppliers', module: 'suppliers', roles: ['admin', 'manager'] },
                { icon: 'fas fa-cog', text: 'Settings', module: 'settings', roles: ['admin'] },
                { icon: 'fas fa-clipboard-list', text: 'Activity Logs', module: 'logs', roles: ['admin'] }
            );
        }

        if (this.userRole === 'manager' || this.userRole === 'admin') {
            commonItems.push(
                { icon: 'fas fa-money-bill-wave', text: 'Expenses', module: 'expenses', roles: ['admin', 'manager'] },
                { icon: 'fas fa-bullhorn', text: 'Notices', module: 'notices', roles: ['admin', 'manager'] }
            );
        }

        return commonItems.filter(item => item.roles.includes(this.userRole));
    }

    async loadModule(moduleName) {
        const mainContent = document.getElementById('mainContent');
        
        switch(moduleName) {
            case 'dashboard':
                this.loadDashboard();
                break;
            case 'sales':
                this.loadSalesModule();
                break;
            case 'inventory':
                this.loadInventoryModule();
                break;
            case 'customers':
                this.loadCustomersModule();
                break;
            case 'reports':
                this.loadReportsModule();
                break;
            case 'debts':
                this.loadDebtsModule();
                break;
            case 'expenses':
                this.loadExpensesModule();
                break;
            case 'users':
                this.loadUsersModule();
                break;
            case 'settings':
                this.loadSettingsModule();
                break;
            case 'notices':
                this.loadNoticesModule();
                break;
            case 'logs':
                this.loadLogsModule();
                break;
            case 'suppliers':
                this.loadSuppliersModule();
                break;
            default:
                this.loadDashboard();
        }
    }

    loadDashboard() {
        const mainContent = document.getElementById('mainContent');
        mainContent.innerHTML = `
            <h2 class="page-title">Dashboard</h2>
            <div class="stats-cards" id="statsCards">
                <!-- Stats will be loaded dynamically -->
            </div>
            <div class="quick-actions" id="quickActions">
                <!-- Quick actions will be loaded based on role -->
            </div>
            <div id="recentActivity" style="margin-top: 30px;">
                <h3>Recent Activity</h3>
                <div id="activityList"></div>
            </div>
        `;
        
        this.loadDashboardStats();
        this.loadQuickActions();
        this.loadRecentActivity();
    }

    async loadDashboardStats() {
        const statsCards = document.getElementById('statsCards');
        
        // Simulate loading stats
        const stats = [
            { title: 'Today\'s Sales', value: '₹0', icon: 'fas fa-rupee-sign', color: '#4CAF50' },
            { title: 'Total Inventory', value: '0 Crates', icon: 'fas fa-box', color: '#2196F3' },
            { title: 'Pending Debts', value: '₹0', icon: 'fas fa-money-bill-wave', color: '#FF9800' },
            { title: 'Active Customers', value: '0', icon: 'fas fa-users', color: '#9C27B0' }
        ];
        
        statsCards.innerHTML = stats.map(stat => `
            <div class="stat-card" style="border-top-color: ${stat.color}">
                <h3>${stat.title}</h3>
                <div class="value">${stat.value}</div>
                <i class="${stat.icon}" style="color: ${stat.color}; margin-top: 10px; font-size: 24px;"></i>
            </div>
        `).join('');
        
        // Load real data from Firestore
        this.loadRealTimeStats();
    }

    async loadRealTimeStats() {
        try {
            // Today's sales
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const todaySales = await db.collection('sales')
                .where('timestamp', '>=', today)
                .where('branch', '==', this.userData.branch || 'main')
                .get();
            
            let todayTotal = 0;
            todaySales.forEach(doc => {
                todayTotal += doc.data().totalAmount || 0;
            });
            
            // Total inventory
            const inventory = await db.collection('inventory')
                .where('branch', '==', this.userData.branch || 'main')
                .get();
            
            let totalCrates = 0;
            inventory.forEach(doc => {
                totalCrates += doc.data().crates || 0;
            });
            
            // Update stats
            document.querySelectorAll('.stat-card')[0].querySelector('.value').textContent = `₹${todayTotal}`;
            document.querySelectorAll('.stat-card')[1].querySelector('.value').textContent = `${totalCrates} Crates`;
            
        } catch (error) {
            console.error('Error loading stats:', error);
        }
    }

    loadQuickActions() {
        const quickActions = document.getElementById('quickActions');
        let actions = [];
        
        switch(this.userRole) {
            case 'sales':
                actions = [
                    { icon: 'fas fa-plus-circle', text: 'New Sale', action: 'newSale' },
                    { icon: 'fas fa-user-plus', text: 'Add Customer', action: 'addCustomer' },
                    { icon: 'fas fa-file-invoice', text: 'Record Payment', action: 'recordPayment' },
                    { icon: 'fas fa-chart-pie', text: 'My Performance', action: 'myPerformance' }
                ];
                break;
            case 'manager':
                actions = [
                    { icon: 'fas fa-box', text: 'Add Stock', action: 'addStock' },
                    { icon: 'fas fa-clipboard-check', text: 'Daily Report', action: 'dailyReport' },
                    { icon: 'fas fa-exclamation-triangle', text: 'Check Alerts', action: 'checkAlerts' },
                    { icon: 'fas fa-chart-bar', text: 'View Reports', action: 'viewReports' }
                ];
                break;
            case 'admin':
                actions = [
                    { icon: 'fas fa-user-plus', text: 'Add User', action: 'addUser' },
                    { icon: 'fas fa-cog', text: 'Settings', action: 'settings' },
                    { icon: 'fas fa-database', text: 'Backup', action: 'backup' },
                    { icon: 'fas fa-chart-line', text: 'Analytics', action: 'analytics' }
                ];
                break;
        }
        
        quickActions.innerHTML = actions.map(action => `
            <div class="action-btn" onclick="authManager.handleQuickAction('${action.action}')">
                <i class="${action.icon}"></i>
                <p>${action.text}</p>
            </div>
        `).join('');
    }

    handleQuickAction(action) {
        switch(action) {
            case 'newSale':
                this.showNewSaleModal();
                break;
            case 'addCustomer':
                this.showAddCustomerModal();
                break;
            case 'addStock':
                this.showAddStockModal();
                break;
            case 'addUser':
                this.showAddUserModal();
                break;
            // Add more actions as needed
        }
    }

    showNewSaleModal() {
        const modal = document.getElementById('actionModal');
        const modalBody = document.getElementById('modalBody');
        const modalTitle = document.getElementById('modalTitle');
        
        modalTitle.textContent = 'New Sale';
        modalBody.innerHTML = `
            <div class="form-group">
                <label>Customer</label>
                <select id="saleCustomer" class="form-control">
                    <option value="">Select Customer</option>
                    <option value="new">New Customer</option>
                </select>
            </div>
            <div class="form-group">
                <label>Sale Type</label>
                <select id="saleType" class="form-control">
                    <option value="crates">By Crates</option>
                    <option value="pieces">By Pieces</option>
                </select>
            </div>
            <div class="form-group">
                <label id="quantityLabel">Number of Crates</label>
                <input type="number" id="saleQuantity" class="form-control" min="1" value="1">
            </div>
            <div class="form-group">
                <label>Price per Crate</label>
                <input type="number" id="salePrice" class="form-control" min="1" value="300">
            </div>
            <div class="form-group">
                <label>Payment Method</label>
                <select id="paymentMethod" class="form-control">
                    <option value="cash">Cash</option>
                    <option value="transfer">Bank Transfer</option>
                    <option value="credit">Credit</option>
                </select>
            </div>
            <div class="form-group" id="creditDetails" style="display: none;">
                <label>Due Date</label>
                <input type="date" id="dueDate" class="form-control">
            </div>
        `;
        
        // Show/hide credit details based on payment method
        document.getElementById('paymentMethod').addEventListener('change', function() {
            document.getElementById('creditDetails').style.display = 
                this.value === 'credit' ? 'block' : 'none';
        });
        
        // Update quantity label based on sale type
        document.getElementById('saleType').addEventListener('change', function() {
            document.getElementById('quantityLabel').textContent = 
                this.value === 'crates' ? 'Number of Crates' : 'Number of Pieces';
        });
        
        modal.classList.add('active');
        
        // Set up confirm button
        document.getElementById('confirmBtn').onclick = async () => {
            await this.processSale();
            modal.classList.remove('active');
        };
    }

    async processSale() {
        const saleData = {
            customerId: document.getElementById('saleCustomer').value,
            saleType: document.getElementById('saleType').value,
            quantity: parseInt(document.getElementById('saleQuantity').value),
            price: parseFloat(document.getElementById('salePrice').value),
            paymentMethod: document.getElementById('paymentMethod').value,
            dueDate: document.getElementById('paymentMethod').value === 'credit' ? 
                     document.getElementById('dueDate').value : null,
            userId: this.currentUser.uid,
            userName: this.userData.name,
            branch: this.userData.branch || 'main',
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        try {
            // Calculate total
            saleData.totalAmount = saleData.quantity * saleData.price;
            
            // Save to Firestore
            await db.collection('sales').add(saleData);
            
            // Update inventory
            await this.updateInventoryAfterSale(saleData);
            
            // Log activity
            await db.collection('activities').add({
                userId: this.currentUser.uid,
                action: 'sale_created',
                details: saleData,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            toastr.success('Sale recorded successfully!');
            this.loadDashboardStats(); // Refresh stats
            
        } catch (error) {
            console.error('Error recording sale:', error);
            toastr.error('Failed to record sale');
            
            // Store in offline queue if online
            if (navigator.onLine) {
                this.addToOfflineQueue('sales', saleData);
            }
        }
    }

    async updateInventoryAfterSale(saleData) {
        try {
            // Get current inventory
            const inventoryRef = db.collection('inventory')
                .where('branch', '==', saleData.branch)
                .where('eggType', '==', 'standard')
                .limit(1);
            
            const snapshot = await inventoryRef.get();
            
            if (!snapshot.empty) {
                const doc = snapshot.docs[0];
                const currentData = doc.data();
                let newCrates = currentData.crates;
                let newPieces = currentData.pieces;
                
                if (saleData.saleType === 'crates') {
                    newCrates -= saleData.quantity;
                } else {
                    // Convert pieces to crates if needed
                    const piecesPerCrate = 30; // Assuming 30 pieces per crate
                    const piecesToReduce = saleData.quantity;
                    const cratesToReduce = Math.floor(piecesToReduce / piecesPerCrate);
                    const remainingPieces = piecesToReduce % piecesPerCrate;
                    
                    newCrates -= cratesToReduce;
                    newPieces -= remainingPieces;
                    
                    if (newPieces < 0) {
                        newCrates -= 1;
                        newPieces = piecesPerCrate + newPieces;
                    }
                }
                
                // Update inventory
                await doc.ref.update({
                    crates: newCrates,
                    pieces: newPieces,
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                });
                
                // Check if stock is low
                if (newCrates < 10) {
                    this.createLowStockAlert(newCrates);
                }
            }
        } catch (error) {
            console.error('Error updating inventory:', error);
        }
    }

    async createLowStockAlert(currentCrates) {
        try {
            await db.collection('alerts').add({
                type: 'low_stock',
                message: `Low inventory alert: Only ${currentCrates} crates remaining!`,
                branch: this.userData.branch || 'main',
                priority: 'high',
                createdAt: firebase.firestore.FieldValue.serverTimestamp(),
                acknowledged: false
            });
            
            // Show notification
            if (Notification.permission === 'granted') {
                new Notification('Low Stock Alert', {
                    body: `Only ${currentCrates} crates remaining!`,
                    icon: '/src/images/icons/icon-72x72.png'
                });
            }
        } catch (error) {
            console.error('Error creating alert:', error);
        }
    }

    addToOfflineQueue(collection, data) {
        if ('serviceWorker' in navigator && 'SyncManager' in window) {
            // Store in IndexedDB
            this.storeOfflineData(collection, data);
            
            // Register for sync
            navigator.serviceWorker.ready.then(registration => {
                registration.sync.register('sync-offline-data');
            });
        } else {
            // Fallback: Store in localStorage
            const queue = JSON.parse(localStorage.getItem('offlineQueue') || '[]');
            queue.push({ collection, data, timestamp: new Date().toISOString() });
            localStorage.setItem('offlineQueue', JSON.stringify(queue));
        }
    }

    async storeOfflineData(collection, data) {
        const db = await this.openOfflineDB();
        const transaction = db.transaction(['offlineQueue'], 'readwrite');
        const store = transaction.objectStore('offlineQueue');
        
        const item = {
            id: Date.now().toString() + Math.random().toString(36).substr(2, 9),
            collection: collection,
            data: data,
            timestamp: new Date().toISOString(),
            userId: this.currentUser.uid
        };
        
        store.add(item);
    }

    openOfflineDB() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open('EggBizOfflineDB', 1);
            
            request.onupgradeneeded = function(event) {
                const db = event.target.result;
                if (!db.objectStoreNames.contains('offlineQueue')) {
                    db.createObjectStore('offlineQueue', { keyPath: 'id' });
                }
            };
            
            request.onsuccess = function(event) {
                resolve(event.target.result);
            };
            
            request.onerror = function(event) {
                reject(event.target.error);
            };
        });
    }

    async loadRecentActivity() {
        try {
            const activities = await db.collection('activities')
                .where('branch', '==', this.userData.branch || 'main')
                .orderBy('timestamp', 'desc')
                .limit(10)
                .get();
            
            const activityList = document.getElementById('activityList');
            activityList.innerHTML = '';
            
            activities.forEach(doc => {
                const activity = doc.data();
                const time = activity.timestamp ? 
                    new Date(activity.timestamp.toDate()).toLocaleTimeString() : '';
                
                const div = document.createElement('div');
                div.className = 'activity-item';
                div.style.padding = '10px';
                div.style.borderBottom = '1px solid #eee';
                div.innerHTML = `
                    <strong>${activity.action.replace('_', ' ').toUpperCase()}</strong>
                    <small style="color: #666; margin-left: 10px;">${time}</small>
                    <p style="margin: 5px 0 0 0; font-size: 14px; color: #555;">
                        ${activity.details ? JSON.stringify(activity.details) : ''}
                    </p>
                `;
                
                activityList.appendChild(div);
            });
        } catch (error) {
            console.error('Error loading activities:', error);
        }
    }
}

// Initialize Auth Manager
const authManager = new AuthManager();