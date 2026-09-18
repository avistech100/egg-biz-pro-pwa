class AuthManager {
    constructor() {
        this.currentUser = null;
        this.userRole = null;
        this.userData = null;
        this.initAuthListeners();
        this.initPricingCache();
    }

    async initPricingCache() {
        try {
            const settingsDoc = await db.collection('settings').doc('pricing').get();
            if (settingsDoc.exists) {
                this.pricingSettings = settingsDoc.data();
                localStorage.setItem('pricing_cache', JSON.stringify(this.pricingSettings));
            }
        } catch (error) {
            console.error('Error loading pricing settings:', error);
            // 使用默认值
            this.pricingSettings = {
                pieces_per_crate: 30,
                selling_price_per_crate: 3000,
                selling_price_per_piece: 100,
                cost_per_crate: 2500,
                currency: '₦'
            };
        }
    }

    getPricingSettings() {
        return this.pricingSettings;
    }

    formatCurrency(amount) {
        const currency = this.pricingSettings?.currency || '₦';
        return `${currency}${parseFloat(amount).toLocaleString('en-NG', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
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
                
                // 记录登录活动
                await db.collection('activities').add({
                    userId: uid,
                    userName: this.userData.name,
                    userRole: this.userRole,
                    action: 'login',
                    details: { timestamp: new Date().toISOString() },
                    branch: this.userData.branch || 'main',
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
        } catch (error) {
            console.error('Error loading user data:', error);
        }
    }

    async login(email, password) {
        try {
            const userCredential = await auth.signInWithEmailAndPassword(email, password);
            
            // 更新最后登录时间
            await db.collection('users').doc(userCredential.user.uid).update({
                lastLogin: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            return { success: true, user: userCredential.user };
        } catch (error) {
            return { success: false, error: this.getErrorMessage(error) };
        }
    }

    getErrorMessage(error) {
        switch(error.code) {
            case 'auth/invalid-email':
                return 'Invalid email address';
            case 'auth/user-disabled':
                return 'Account disabled';
            case 'auth/user-not-found':
                return 'User not found';
            case 'auth/wrong-password':
                return 'Incorrect password';
            case 'auth/too-many-requests':
                return 'Too many attempts. Try again later';
            default:
                return 'Login failed. Please try again';
        }
    }

    async logout() {
        try {
            // 记录活动
            if (this.currentUser) {
                await db.collection('activities').add({
                    userId: this.currentUser.uid,
                    userName: this.userData.name,
                    userRole: this.userRole,
                    action: 'logout',
                    details: { timestamp: new Date().toISOString() },
                    branch: this.userData.branch || 'main',
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
            
            await auth.signOut();
            this.currentUser = null;
            this.userRole = null;
            this.userData = null;
            
            toastr.success('Logout successful');
            return { success: true };
        } catch (error) {
            console.error('Logout error:', error);
            return { success: false, error: error.message };
        }
    }

    updateUIWithUserData() {
        if (this.userData) {
            document.getElementById('currentUser').textContent = this.userData.name;
            document.getElementById('sidebarUserName').textContent = this.userData.name;
            document.getElementById('sidebarUserRole').textContent = this.userRole.toUpperCase();
            document.getElementById('sidebarUserBranch').textContent = `Branch: ${this.userData.branch || 'Main'}`;
            
            // 更新导航
            this.loadNavigation();
        }
    }

    showApp() {
        document.getElementById('authContainer').style.display = 'none';
        document.getElementById('appContainer').style.display = 'block';
        this.loadDashboard();
    }

    showAuth() {
        document.getElementById('authContainer').style.display = 'flex';
        document.getElementById('appContainer').style.display = 'none';
        // 清空表单
        document.getElementById('loginEmail').value = '';
        document.getElementById('loginPassword').value = '';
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
        
        // 添加注销按钮到导航
        const logoutLi = document.createElement('li');
        logoutLi.className = 'nav-item';
        
        const logoutLink = document.createElement('a');
        logoutLink.href = '#';
        logoutLink.className = 'nav-link';
        logoutLink.innerHTML = '<i class="fas fa-sign-out-alt"></i> Logout';
        logoutLink.onclick = (e) => {
            e.preventDefault();
            this.logout();
        };
        
        logoutLi.appendChild(logoutLink);
        navMenu.appendChild(logoutLi);
    }

    getNavigationItems() {
        const commonItems = [
            { icon: 'fas fa-home', text: 'Dashboard', module: 'dashboard', roles: ['admin', 'manager', 'sales'] },
            { icon: 'fas fa-shopping-cart', text: 'Sales', module: 'sales', roles: ['admin', 'manager', 'sales'] },
            { icon: 'fas fa-box', text: 'Inventory', module: 'inventory', roles: ['admin', 'manager'] },
            { icon: 'fas fa-money-bill-wave', text: 'Cash Management', module: 'cash', roles: ['admin', 'manager'] },
            { icon: 'fas fa-chart-line', text: 'Reports', module: 'reports', roles: ['admin', 'manager'] }
        ];

        if (this.userRole === 'admin') {
            commonItems.push(
                { icon: 'fas fa-user-cog', text: 'User Management', module: 'users', roles: ['admin'] },
                { icon: 'fas fa-cog', text: 'Settings', module: 'settings', roles: ['admin', 'manager'] }
            );
        }

        if (this.userRole === 'manager' || this.userRole === 'admin') {
            commonItems.push(
                { icon: 'fas fa-money-bill-wave', text: 'Expenses', module: 'expenses', roles: ['admin', 'manager'] }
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
                InventoryModule.loadInventoryModule();
                break;
            case 'cash':
                CashModule.loadCashModule();
                break;
            case 'reports':
                ReportsModule.loadReportsModule();
                break;
            case 'expenses':
                this.loadExpensesModule();
                break;
            case 'users':
                this.loadUsersModule();
                break;
            case 'settings':
                SettingsModule.loadSettingsModule();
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
        
        try {
            // 加载现金数据
            const cashDoc = await db.collection('cash').doc('main').get();
            const cashData = cashDoc.exists ? cashDoc.data() : { 
                cash_at_hand: 0, 
                cash_in_wallet: 0,
                total_cash: 0
            };
            
            // 今日销售额
            const today = new Date();
            today.setHours(0, 0, 0, 0);
            const todaySales = await db.collection('sales')
                .where('timestamp', '>=', today)
                .where('branch', '==', 'main')
                .get();
            
            let todayTotal = 0;
            todaySales.forEach(doc => {
                todayTotal += doc.data().total_amount || 0;
            });
            
            // 总库存
            const inventory = await db.collection('inventory').doc('main_standard').get();
            const inventoryData = inventory.exists ? inventory.data() : { total_pieces: 0 };
            
            // 今日利润
            const todayProfit = await this.calculateDailyProfit(today);
            
            statsCards.innerHTML = `
                <div class="stat-card" style="border-top-color: #4CAF50">
                    <h3>Cash at Hand</h3>
                    <div class="value">${this.formatCurrency(cashData.cash_at_hand || 0)}</div>
                    <i class="fas fa-money-bill-wave" style="color: #4CAF50; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #2196F3">
                    <h3>Cash in Wallet</h3>
                    <div class="value">${this.formatCurrency(cashData.cash_in_wallet || 0)}</div>
                    <i class="fas fa-wallet" style="color: #2196F3; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #FF9800">
                    <h3>Today's Sales</h3>
                    <div class="value">${this.formatCurrency(todayTotal)}</div>
                    <i class="fas fa-rupee-sign" style="color: #FF9800; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #9C27B0">
                    <h3>Total Inventory</h3>
                    <div class="value">${Math.floor((inventoryData.total_pieces || 0) / (this.pricingSettings.pieces_per_crate || 30))} Crates</div>
                    <i class="fas fa-egg" style="color: #9C27B0; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #4CAF50">
                    <h3>Today's Profit</h3>
                    <div class="value">${this.formatCurrency(todayProfit)}</div>
                    <i class="fas fa-chart-line" style="color: #4CAF50; margin-top: 10px; font-size: 24px;"></i>
                </div>
            `;
            
        } catch (error) {
            console.error('Error loading dashboard stats:', error);
        }
    }

    async calculateDailyProfit(date) {
        try {
            const startOfDay = new Date(date);
            startOfDay.setHours(0, 0, 0, 0);
            const endOfDay = new Date(date);
            endOfDay.setHours(23, 59, 59, 999);
            
            const sales = await db.collection('sales')
                .where('timestamp', '>=', startOfDay)
                .where('timestamp', '<=', endOfDay)
                .where('branch', '==', 'main')
                .get();
            
            let totalRevenue = 0;
            let totalCogs = 0;
            
            sales.forEach(doc => {
                const sale = doc.data();
                totalRevenue += sale.total_amount || 0;
                totalCogs += sale.cogs || 0;
            });
            
            return totalRevenue - totalCogs;
        } catch (error) {
            console.error('Error calculating daily profit:', error);
            return 0;
        }
    }

    loadQuickActions() {
        const quickActions = document.getElementById('quickActions');
        let actions = [];
        
        switch(this.userRole) {
            case 'sales':
                actions = [
                    { icon: 'fas fa-plus-circle', text: 'New Sale', action: 'newSale' },
                    { icon: 'fas fa-chart-pie', text: 'My Sales', action: 'mySales' }
                ];
                break;
            case 'manager':
                actions = [
                    { icon: 'fas fa-box', text: 'Add Stock', action: 'addStock' },
                    { icon: 'fas fa-chart-bar', text: 'View Reports', action: 'viewReports' },
                    { icon: 'fas fa-user-plus', text: 'Add Sales User', action: 'addSalesUser' }
                ];
                break;
            case 'admin':
                actions = [
                    { icon: 'fas fa-user-plus', text: 'Add User', action: 'addUser' },
                    { icon: 'fas fa-cog', text: 'Settings', action: 'settings' },
                    { icon: 'fas fa-chart-line', text: 'Profit Report', action: 'profitReport' }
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
            case 'addStock':
                InventoryModule.showAddStockModal();
                break;
            case 'addUser':
            case 'addSalesUser':
                this.showAddUserModal(action === 'addSalesUser' ? 'sales' : null);
                break;
            case 'settings':
                SettingsModule.loadSettingsModule();
                break;
            case 'profitReport':
                ReportsModule.loadProfitReport();
                break;
            case 'mySales':
                this.loadSalesModule();
                break;
            case 'viewReports':
                ReportsModule.loadReportsModule();
                break;
        }
    }

    showNewSaleModal() {
        const modal = document.getElementById('actionModal');
        const modalBody = document.getElementById('modalBody');
        const modalTitle = document.getElementById('modalTitle');
        
        modalTitle.textContent = 'New Sale';
        modalBody.innerHTML = `
            <div class="form-group">
                <label>Customer Name (Optional)</label>
                <input type="text" id="saleCustomerName" class="form-control" placeholder="Enter customer name">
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
                <label>Price per ${document.getElementById('saleType').value === 'crates' ? 'Crate' : 'Piece'}</label>
                <input type="text" id="salePrice" class="form-control" readonly 
                       value="${document.getElementById('saleType').value === 'crates' ? 
                         this.formatCurrency(this.pricingSettings.selling_price_per_crate || 3000) : 
                         this.formatCurrency(this.pricingSettings.selling_price_per_piece || 100)}">
            </div>
            <div class="form-group">
                <label>Total Amount</label>
                <input type="text" id="saleTotal" class="form-control" readonly>
            </div>
            <div class="form-group">
                <label>Payment Method</label>
                <select id="paymentMethod" class="form-control">
                    <option value="cash">Cash (Hand)</option>
                    <option value="wallet">Wallet</option>
                </select>
            </div>
        `;
        
        // 计算总金额
        const calculateTotal = () => {
            const quantity = parseInt(document.getElementById('saleQuantity').value) || 0;
            const isCrates = document.getElementById('saleType').value === 'crates';
            const price = isCrates ? 
                (this.pricingSettings.selling_price_per_crate || 3000) : 
                (this.pricingSettings.selling_price_per_piece || 100);
            const total = quantity * price;
            document.getElementById('saleTotal').value = this.formatCurrency(total);
        };
        
        document.getElementById('saleType').addEventListener('change', function() {
            const isCrates = this.value === 'crates';
            document.getElementById('quantityLabel').textContent = 
                isCrates ? 'Number of Crates' : 'Number of Pieces';
            document.getElementById('salePrice').value = 
                isCrates ? 
                    authManager.formatCurrency(authManager.pricingSettings.selling_price_per_crate || 3000) :
                    authManager.formatCurrency(authManager.pricingSettings.selling_price_per_piece || 100);
            calculateTotal();
        });
        
        document.getElementById('saleQuantity').addEventListener('input', calculateTotal);
        
        // 初始计算
        calculateTotal();
        
        modal.classList.add('active');
        
        // 设置确认按钮
        document.getElementById('confirmBtn').onclick = async () => {
            await this.processSale();
        };
    }

    async processSale() {
        const customerName = document.getElementById('saleCustomerName').value.trim();
        const saleType = document.getElementById('saleType').value;
        const quantity = parseInt(document.getElementById('saleQuantity').value) || 0;
        const paymentMethod = document.getElementById('paymentMethod').value;
        
        if (quantity <= 0) {
            toastr.error('Please enter a valid quantity');
            return;
        }
        
        // 计算总金额
        const isCrates = saleType === 'crates';
        const unitPrice = isCrates ? 
            (this.pricingSettings.selling_price_per_crate || 3000) : 
            (this.pricingSettings.selling_price_per_piece || 100);
        const totalAmount = quantity * unitPrice;
        
        // 转换为 pieces
        const piecesSold = isCrates ? 
            quantity * (this.pricingSettings.pieces_per_crate || 30) : 
            quantity;
        
        try {
            // 检查库存
            const inventoryDoc = await db.collection('inventory').doc('main_standard').get();
            const inventory = inventoryDoc.exists ? inventoryDoc.data() : { total_pieces: 0 };
            
            if ((inventory.total_pieces || 0) < piecesSold) {
                toastr.error(`Insufficient inventory. Available: ${inventory.total_pieces} pieces`);
                return;
            }
            
            // 使用 FIFO 计算 COGS
            const fifoResult = await this.calculateFIFOCogs(piecesSold);
            if (!fifoResult.success) {
                toastr.error(fifoResult.error);
                return;
            }
            
            const saleData = {
                sale_id: `sale_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
                customer_name: customerName || 'Walk-in Customer',
                sale_type: saleType,
                quantity: quantity,
                unit_price: unitPrice,
                total_amount: totalAmount,
                pieces_sold: piecesSold,
                cogs: fifoResult.cogs,
                profit: totalAmount - fifoResult.cogs,
                payment_method: paymentMethod,
                user_id: this.currentUser.uid,
                user_name: this.userData.name,
                user_role: this.userRole,
                branch: 'main',
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                created_at: new Date().toISOString(),
                consumed_layers: fifoResult.consumedLayers
            };
            
            // 如果离线，添加到队列
            if (!navigator.onLine) {
                offlineSyncManager.addToQueue('sales', saleData, 'create');
                toastr.success('Sale queued for offline sync. Will sync when online.');
                document.getElementById('actionModal').classList.remove('active');
                return;
            }
            
            // 在线处理
            await this.processSaleOnline(saleData);
            
        } catch (error) {
            console.error('Error processing sale:', error);
            toastr.error('Failed to process sale');
        }
    }

    async processSaleOnline(saleData) {
        try {
            // 1. 更新库存层 (FIFO)
            for (const layer of saleData.consumed_layers) {
                await db.collection('stock_layers').doc(layer.layer_id).update({
                    pieces_remaining: firebase.firestore.FieldValue.increment(-layer.pieces_consumed),
                    last_consumed: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
            
            // 2. 更新库存汇总
            await db.collection('inventory').doc('main_standard').update({
                total_pieces: firebase.firestore.FieldValue.increment(-saleData.pieces_sold),
                total_crates: firebase.firestore.FieldValue.increment(-Math.floor(saleData.pieces_sold / (this.pricingSettings.pieces_per_crate || 30))),
                last_updated: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            // 3. 更新现金账户
            const cashUpdate = {};
            if (saleData.payment_method === 'cash') {
                cashUpdate.cash_at_hand = firebase.firestore.FieldValue.increment(saleData.total_amount);
            } else {
                cashUpdate.cash_in_wallet = firebase.firestore.FieldValue.increment(saleData.total_amount);
            }
            cashUpdate.total_cash = firebase.firestore.FieldValue.increment(saleData.total_amount);
            cashUpdate.last_updated = firebase.firestore.FieldValue.serverTimestamp();
            
            await db.collection('cash').doc('main').update(cashUpdate);
            
            // 4. 保存销售记录
            await db.collection('sales').doc(saleData.sale_id).set(saleData);
            
            // 5. 记录活动
            await db.collection('activities').add({
                action: 'sale_created',
                details: {
                    sale_id: saleData.sale_id,
                    amount: saleData.total_amount,
                    profit: saleData.profit,
                    customer: saleData.customer_name
                },
                user_id: this.currentUser.uid,
                user_name: this.userData.name,
                user_role: this.userRole,
                branch: 'main',
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                reference: saleData.sale_id
            });
            
            toastr.success('Sale recorded successfully!');
            document.getElementById('actionModal').classList.remove('active');
            
            // 刷新仪表板
            this.loadDashboardStats();
            this.loadRecentActivity();
            
        } catch (error) {
            console.error('Error saving sale:', error);
            toastr.error('Failed to record sale');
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

    async loadRecentActivity() {
        try {
            let query = db.collection('activities')
                .where('branch', '==', 'main')
                .orderBy('timestamp', 'desc')
                .limit(20);
            
            // 如果是销售员，只显示自己的活动
            if (this.userRole === 'sales') {
                query = query.where('user_id', '==', this.currentUser.uid);
            }
            
            const snapshot = await query.get();
            
            const activityList = document.getElementById('activityList');
            
            if (snapshot.empty) {
                activityList.innerHTML = '<p>No recent activity</p>';
                return;
            }
            
            let activitiesHTML = '<div class="activity-feed">';
            
            snapshot.forEach(doc => {
                const activity = doc.data();
                const timestamp = activity.timestamp ? 
                    new Date(activity.timestamp.toDate()).toLocaleString() : 
                    'N/A';
                
                let actionText = '';
                let icon = 'fas fa-info-circle';
                
                switch(activity.action) {
                    case 'login':
                        actionText = 'logged in';
                        icon = 'fas fa-sign-in-alt';
                        break;
                    case 'logout':
                        actionText = 'logged out';
                        icon = 'fas fa-sign-out-alt';
                        break;
                    case 'sale_created':
                        actionText = `created sale ₦${(activity.details.amount || 0).toLocaleString()}`;
                        icon = 'fas fa-shopping-cart';
                        break;
                    case 'stock_added':
                        actionText = `added stock`;
                        icon = 'fas fa-box';
                        break;
                    case 'user_created':
                        actionText = `created user ${activity.details.user_name || ''}`;
                        icon = 'fas fa-user-plus';
                        break;
                    default:
                        actionText = activity.action;
                }
                
                activitiesHTML += `
                    <div class="activity-item" style="padding: 10px; border-bottom: 1px solid #eee; display: flex; align-items: center;">
                        <i class="${icon}" style="margin-right: 10px; color: #666;"></i>
                        <div style="flex: 1;">
                            <strong>${activity.user_name || 'System'}</strong> ${actionText}
                            <div style="font-size: 12px; color: #888;">
                                ${timestamp}
                                ${activity.reference ? ` • Ref: ${activity.reference}` : ''}
                            </div>
                        </div>
                        ${this.userRole === 'admin' ? `
                            <button class="btn" onclick="authManager.deleteActivity('${doc.id}')" style="padding: 2px 8px; font-size: 12px;">
                                <i class="fas fa-trash"></i>
                            </button>
                        ` : ''}
                    </div>
                `;
            });
            
            activitiesHTML += '</div>';
            activityList.innerHTML = activitiesHTML;
            
        } catch (error) {
            console.error('Error loading activities:', error);
            document.getElementById('activityList').innerHTML = 
                '<p style="color: #F44336;">Error loading activities. Please try again.</p>';
        }
    }

    async deleteActivity(activityId) {
        if (confirm('Delete this activity?')) {
            try {
                await db.collection('activities').doc(activityId).delete();
                toastr.success('Activity deleted');
                this.loadRecentActivity();
            } catch (error) {
                console.error('Error deleting activity:', error);
                toastr.error('Failed to delete activity');
            }
        }
    }

    showAddUserModal(role = null) {
        const modal = document.getElementById('actionModal');
        const modalBody = document.getElementById('modalBody');
        const modalTitle = document.getElementById('modalTitle');
        
        modalTitle.textContent = role === 'sales' ? 'Add Sales User' : 'Add User';
        
        let roleOptions = '';
        if (this.userRole === 'admin') {
            roleOptions = `
                <option value="manager">Manager</option>
                <option value="sales" ${role === 'sales' ? 'selected' : ''}>Sales</option>
            `;
        } else if (this.userRole === 'manager') {
            roleOptions = '<option value="sales" selected>Sales</option>';
        }
        
        modalBody.innerHTML = `
            <div class="form-group">
                <label>Full Name *</label>
                <input type="text" id="newUserName" class="form-control" placeholder="Enter full name" required>
            </div>
            <div class="form-group">
                <label>Email *</label>
                <input type="email" id="newUserEmail" class="form-control" placeholder="Enter email" required>
            </div>
            <div class="form-group">
                <label>Phone Number</label>
                <input type="tel" id="newUserPhone" class="form-control" placeholder="Enter phone number">
            </div>
            <div class="form-group">
                <label>Role</label>
                <select id="newUserRole" class="form-control" ${this.userRole === 'manager' ? 'disabled' : ''}>
                    ${roleOptions}
                </select>
            </div>
            <div class="form-group">
                <label>Password *</label>
                <input type="password" id="newUserPassword" class="form-control" placeholder="Enter password" required>
                <small>Minimum 8 characters</small>
            </div>
            <div class="form-group">
                <label>Confirm Password *</label>
                <input type="password" id="newUserConfirmPassword" class="form-control" placeholder="Confirm password" required>
            </div>
        `;
        
        modal.classList.add('active');
        
        document.getElementById('confirmBtn').onclick = async () => {
            await this.createUser();
        };
    }

    async createUser() {
        const name = document.getElementById('newUserName').value.trim();
        const email = document.getElementById('newUserEmail').value.trim();
        const phone = document.getElementById('newUserPhone').value.trim();
        const role = document.getElementById('newUserRole').value;
        const password = document.getElementById('newUserPassword').value;
        const confirmPassword = document.getElementById('newUserConfirmPassword').value;
        
        // 验证
        if (!name || !email || !password) {
            toastr.error('Please fill all required fields');
            return;
        }
        
        if (password !== confirmPassword) {
            toastr.error('Passwords do not match');
            return;
        }
        
        if (password.length < 8) {
            toastr.error('Password must be at least 8 characters');
            return;
        }
        
        // 权限检查
        if (this.userRole === 'manager' && role !== 'sales') {
            toastr.error('Managers can only create Sales users');
            return;
        }
        
        try {
            // 使用 Firebase Auth 创建用户
            // 注意：这需要在 Firebase 控制台中启用相应权限
            // 对于生产环境，您需要使用 Cloud Functions 或 Admin SDK
            
            toastr.info('User creation requires server-side implementation');
            
            // 记录活动
            await db.collection('activities').add({
                action: 'user_creation_requested',
                details: { name, email, role, requested_by: this.userData.name },
                user_id: this.currentUser.uid,
                user_name: this.userData.name,
                user_role: this.userRole,
                branch: 'main',
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                reference: `user_req_${Date.now()}`
            });
            
            toastr.success('User creation request submitted. Admin will process.');
            document.getElementById('actionModal').classList.remove('active');
            
        } catch (error) {
            console.error('Error creating user:', error);
            toastr.error('Failed to create user');
        }
    }

    loadSalesModule() {
        const mainContent = document.getElementById('mainContent');
        mainContent.innerHTML = `
            <h2 class="page-title">Sales</h2>
            
            <div style="display: flex; gap: 15px; margin-bottom: 20px; flex-wrap: wrap;">
                <button class="btn btn-primary" onclick="authManager.showNewSaleModal()">
                    <i class="fas fa-plus"></i> New Sale
                </button>
                <div style="margin-left: auto;">
                    <select id="salesFilter" class="form-control" onchange="authManager.filterSales()" style="width: 200px;">
                        <option value="today">Today</option>
                        <option value="week">Last 7 Days</option>
                        <option value="month">This Month</option>
                        <option value="all">All Time</option>
                    </select>
                </div>
            </div>
            
            <div id="salesTableContainer">
                <div id="salesTable"></div>
                <div id="salesPagination" style="margin-top: 20px; text-align: center;"></div>
            </div>
        `;
        
        this.loadSalesTable();
    }

    async loadSalesTable(filter = 'today') {
        const salesTable = document.getElementById('salesTable');
        
        try {
            let query = db.collection('sales')
                .where('branch', '==', 'main');
            
            // 应用时间筛选
            const now = new Date();
            if (filter === 'today') {
                const today = new Date();
                today.setHours(0, 0, 0, 0);
                query = query.where('timestamp', '>=', today);
            } else if (filter === 'week') {
                const weekAgo = new Date();
                weekAgo.setDate(weekAgo.getDate() - 7);
                query = query.where('timestamp', '>=', weekAgo);
            } else if (filter === 'month') {
                const monthAgo = new Date();
                monthAgo.setMonth(monthAgo.getMonth() - 1);
                query = query.where('timestamp', '>=', monthAgo);
            }
            
            // 如果是销售员，只显示自己的销售
            if (this.userRole === 'sales') {
                query = query.where('user_id', '==', this.currentUser.uid);
            }
            
            // 按时间排序
            query = query.orderBy('timestamp', 'desc').limit(50);
            
            const snapshot = await query.get();
            
            if (snapshot.empty) {
                salesTable.innerHTML = '<p>No sales found</p>';
                return;
            }
            
            let tableHTML = `
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Customer</th>
                            <th>Type</th>
                            <th>Quantity</th>
                            <th>Amount</th>
                            <th>COGS</th>
                            <th>Profit</th>
                            <th>Payment</th>
                            <th>Salesperson</th>
                            ${this.userRole === 'admin' ? '<th>Actions</th>' : ''}
                        </tr>
                    </thead>
                    <tbody>
            `;
            
            let totalAmount = 0;
            let totalCogs = 0;
            let totalProfit = 0;
            
            snapshot.forEach(doc => {
                const sale = doc.data();
                const date = sale.timestamp ? 
                    new Date(sale.timestamp.toDate()).toLocaleDateString() : 'N/A';
                
                totalAmount += sale.total_amount || 0;
                totalCogs += sale.cogs || 0;
                totalProfit += sale.profit || 0;
                
                tableHTML += `
                    <tr>
                        <td>${date}</td>
                        <td>${sale.customer_name || '-'}</td>
                        <td>${sale.sale_type}</td>
                        <td>${sale.quantity} ${sale.sale_type === 'crates' ? 'crates' : 'pieces'}</td>
                        <td>${this.formatCurrency(sale.total_amount || 0)}</td>
                        <td>${this.formatCurrency(sale.cogs || 0)}</td>
                        <td style="color: ${(sale.profit || 0) >= 0 ? '#4CAF50' : '#F44336'}">
                            ${this.formatCurrency(sale.profit || 0)}
                        </td>
                        <td>${sale.payment_method}</td>
                        <td>${sale.user_name}</td>
                        ${this.userRole === 'admin' ? `
                            <td>
                                <button class="btn" onclick="authManager.deleteSale('${doc.id}')" 
                                        style="padding: 2px 8px; color: #F44336;">
                                    <i class="fas fa-trash"></i>
                                </button>
                            </td>
                        ` : ''}
                    </tr>
                `;
            });
            
            tableHTML += `
                    </tbody>
                    <tfoot>
                        <tr style="background-color: #f9f9f9; font-weight: bold;">
                            <td colspan="4">TOTAL</td>
                            <td>${this.formatCurrency(totalAmount)}</td>
                            <td>${this.formatCurrency(totalCogs)}</td>
                            <td style="color: ${totalProfit >= 0 ? '#4CAF50' : '#F44336'}">
                                ${this.formatCurrency(totalProfit)}
                            </td>
                            <td colspan="${this.userRole === 'admin' ? '3' : '2'}"></td>
                        </tr>
                    </tfoot>
                </table>
            `;
            
            salesTable.innerHTML = tableHTML;
            
        } catch (error) {
            console.error('Error loading sales:', error);
            salesTable.innerHTML = '<p>Error loading sales. Please try again.</p>';
        }
    }

    filterSales() {
        const filter = document.getElementById('salesFilter').value;
        this.loadSalesTable(filter);
    }

    async deleteSale(saleId) {
        if (confirm('Delete this sale? This action cannot be undone.')) {
            try {
                // 软删除：标记为已删除
                await db.collection('sales').doc(saleId).update({
                    deleted: true,
                    deleted_by: this.currentUser.uid,
                    deleted_at: firebase.firestore.FieldValue.serverTimestamp(),
                    deleted_reason: 'Manual deletion by admin'
                });
                
                toastr.success('Sale marked as deleted');
                this.loadSalesTable();
                
                // 记录活动
                await db.collection('activities').add({
                    action: 'sale_deleted',
                    details: { sale_id: saleId },
                    user_id: this.currentUser.uid,
                    user_name: this.userData.name,
                    user_role: this.userRole,
                    branch: 'main',
                    timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                    reference: saleId
                });
                
            } catch (error) {
                console.error('Error deleting sale:', error);
                toastr.error('Failed to delete sale');
            }
        }
    }
}

// 初始化认证管理器
authManager = new AuthManager();