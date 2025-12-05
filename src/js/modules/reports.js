class ReportsModule {
    static currentChart = null;
    
    static async loadReportsModule() {
        const mainContent = document.getElementById('mainContent');
        
        mainContent.innerHTML = `
            <h2 class="page-title">Reports & Analytics</h2>
            
            <div style="display: flex; gap: 15px; margin-bottom: 20px; flex-wrap: wrap;">
                <select id="reportType" class="form-control" style="max-width: 200px;" onchange="ReportsModule.loadReport()">
                    <option value="sales">Sales Report</option>
                    <option value="inventory">Inventory Report</option>
                    <option value="customer">Customer Report</option>
                    <option value="profit">Profit & Loss</option>
                    <option value="expenses">Expenses Report</option>
                    <option value="performance">Staff Performance</option>
                </select>
                
                <select id="reportPeriod" class="form-control" style="max-width: 150px;" onchange="ReportsModule.loadReport()">
                    <option value="today">Today</option>
                    <option value="yesterday">Yesterday</option>
                    <option value="week" selected>This Week</option>
                    <option value="month">This Month</option>
                    <option value="quarter">This Quarter</option>
                    <option value="year">This Year</option>
                    <option value="custom">Custom Range</option>
                </select>
                
                <div id="customDateRange" style="display: none; gap: 10px; align-items: center;">
                    <input type="date" id="startDate" class="form-control" style="width: 150px;">
                    <span>to</span>
                    <input type="date" id="endDate" class="form-control" style="width: 150px;">
                    <button class="btn btn-primary" onclick="ReportsModule.loadReport()">Apply</button>
                </div>
                
                <button class="btn" onclick="ReportsModule.exportReport()">
                    <i class="fas fa-file-export"></i> Export
                </button>
                
                <button class="btn" onclick="ReportsModule.printReport()">
                    <i class="fas fa-print"></i> Print
                </button>
            </div>
            
            <div class="stats-cards" id="reportStats">
                <!-- Report stats will be loaded here -->
            </div>
            
            <div style="margin-top: 30px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                    <h3 id="reportTitle">Sales Report</h3>
                    <div>
                        <select id="chartType" class="form-control" style="width: auto; display: inline-block;" 
                                onchange="ReportsModule.renderChart()">
                            <option value="bar">Bar Chart</option>
                            <option value="line">Line Chart</option>
                            <option value="pie">Pie Chart</option>
                            <option value="doughnut">Doughnut Chart</option>
                        </select>
                    </div>
                </div>
                
                <div style="background: white; border-radius: 10px; padding: 20px; margin-bottom: 20px;">
                    <canvas id="reportChart" height="300"></canvas>
                </div>
                
                <div id="reportTableContainer">
                    <div id="reportTable"></div>
                </div>
            </div>
        `;
        
        // Initialize date pickers
        const today = new Date();
        const yesterday = new Date(today);
        yesterday.setDate(yesterday.getDate() - 1);
        
        document.getElementById('startDate').value = yesterday.toISOString().split('T')[0];
        document.getElementById('endDate').value = today.toISOString().split('T')[0];
        
        // Handle custom date range toggle
        document.getElementById('reportPeriod').addEventListener('change', function() {
            document.getElementById('customDateRange').style.display = 
                this.value === 'custom' ? 'flex' : 'none';
        });
        
        // Load initial report
        await this.loadReport();
    }

    static async loadReport() {
        const reportType = document.getElementById('reportType').value;
        const period = document.getElementById('reportPeriod').value;
        
        // Update report title
        document.getElementById('reportTitle').textContent = 
            `${this.getReportTypeName(reportType)} - ${this.getPeriodName(period)}`;
        
        // Show loading
        document.getElementById('reportStats').innerHTML = '<p>Loading...</p>';
        document.getElementById('reportTable').innerHTML = '<p>Loading...</p>';
        
        // Load report data
        switch(reportType) {
            case 'sales':
                await this.loadSalesReport(period);
                break;
            case 'inventory':
                await this.loadInventoryReport(period);
                break;
            case 'customer':
                await this.loadCustomerReport(period);
                break;
            case 'profit':
                await this.loadProfitReport(period);
                break;
            case 'expenses':
                await this.loadExpensesReport(period);
                break;
            case 'performance':
                await this.loadPerformanceReport(period);
                break;
        }
    }

    static getReportTypeName(type) {
        const names = {
            sales: 'Sales Report',
            inventory: 'Inventory Report',
            customer: 'Customer Report',
            profit: 'Profit & Loss Report',
            expenses: 'Expenses Report',
            performance: 'Staff Performance Report'
        };
        return names[type] || 'Report';
    }

    static getPeriodName(period) {
        const today = new Date();
        const names = {
            today: 'Today',
            yesterday: 'Yesterday',
            week: 'This Week',
            month: 'This Month',
            quarter: 'This Quarter',
            year: 'This Year',
            custom: 'Custom Range'
        };
        
        if (period === 'custom') {
            const start = document.getElementById('startDate').value;
            const end = document.getElementById('endDate').value;
            return `${start} to ${end}`;
        }
        
        return names[period] || period;
    }

    static getDateRange(period) {
        const today = new Date();
        today.setHours(0, 0, 0, 0);
        
        let startDate = new Date(today);
        let endDate = new Date(today);
        endDate.setHours(23, 59, 59, 999);
        
        switch(period) {
            case 'today':
                break;
            case 'yesterday':
                startDate.setDate(today.getDate() - 1);
                endDate.setDate(today.getDate() - 1);
                break;
            case 'week':
                startDate.setDate(today.getDate() - today.getDay()); // Sunday
                break;
            case 'month':
                startDate.setDate(1);
                break;
            case 'quarter':
                const quarter = Math.floor(today.getMonth() / 3);
                startDate.setMonth(quarter * 3, 1);
                break;
            case 'year':
                startDate.setMonth(0, 1);
                break;
            case 'custom':
                startDate = new Date(document.getElementById('startDate').value);
                endDate = new Date(document.getElementById('endDate').value);
                endDate.setHours(23, 59, 59, 999);
                break;
        }
        
        return { startDate, endDate };
    }

    static async loadSalesReport(period) {
        const { startDate, endDate } = this.getDateRange(period);
        
        try {
            // Get sales data
            const salesSnapshot = await db.collection('sales')
                .where('timestamp', '>=', startDate)
                .where('timestamp', '<=', endDate)
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            let totalSales = 0;
            let totalTransactions = 0;
            let avgTransaction = 0;
            const salesByDay = {};
            const salesByProduct = {};
            const salesByStaff = {};
            
            salesSnapshot.forEach(doc => {
                const sale = doc.data();
                totalSales += sale.totalAmount || 0;
                totalTransactions++;
                
                // Group by day
                const saleDate = sale.timestamp ? 
                    new Date(sale.timestamp.toDate()).toLocaleDateString() : 'Unknown';
                salesByDay[saleDate] = (salesByDay[saleDate] || 0) + (sale.totalAmount || 0);
                
                // Group by product type (simplified - could be enhanced)
                const productType = sale.eggType || 'standard';
                salesByProduct[productType] = (salesByProduct[productType] || 0) + (sale.totalAmount || 0);
                
                // Group by staff
                const staffName = sale.userName || 'Unknown';
                salesByStaff[staffName] = (salesByStaff[staffName] || 0) + (sale.totalAmount || 0);
            });
            
            avgTransaction = totalTransactions > 0 ? totalSales / totalTransactions : 0;
            
            // Update stats
            document.getElementById('reportStats').innerHTML = `
                <div class="stat-card" style="border-top-color: #4CAF50">
                    <h3>Total Sales</h3>
                    <div class="value">₹${totalSales.toFixed(2)}</div>
                    <i class="fas fa-rupee-sign" style="color: #4CAF50; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #2196F3">
                    <h3>Transactions</h3>
                    <div class="value">${totalTransactions}</div>
                    <i class="fas fa-receipt" style="color: #2196F3; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #FF9800">
                    <h3>Avg. Transaction</h3>
                    <div class="value">₹${avgTransaction.toFixed(2)}</div>
                    <i class="fas fa-chart-line" style="color: #FF9800; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #9C27B0">
                    <h3>Daily Avg.</h3>
                    <div class="value">₹${(totalSales / Object.keys(salesByDay).length || 1).toFixed(2)}</div>
                    <i class="fas fa-calendar-day" style="color: #9C27B0; margin-top: 10px; font-size: 24px;"></i>
                </div>
            `;
            
            // Prepare data for chart
            const chartLabels = Object.keys(salesByDay);
            const chartData = Object.values(salesByDay);
            
            this.renderChart(chartLabels, chartData, 'Sales by Day');
            
            // Prepare table data
            const tableData = salesSnapshot.docs.map(doc => {
                const sale = doc.data();
                const date = sale.timestamp ? 
                    new Date(sale.timestamp.toDate()).toLocaleDateString() : 'N/A';
                return {
                    id: doc.id,
                    date: date,
                    customer: sale.customerName || 'Walk-in',
                    type: sale.saleType,
                    quantity: sale.quantity,
                    amount: sale.totalAmount || 0,
                    staff: sale.userName || 'Unknown'
                };
            });
            
            this.renderSalesTable(tableData);
            
        } catch (error) {
            console.error('Error loading sales report:', error);
            toastr.error('Failed to load sales report');
        }
    }

    static async loadInventoryReport(period) {
        try {
            const inventorySnapshot = await db.collection('inventory')
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            let totalValue = 0;
            let totalCrates = 0;
            let totalPieces = 0;
            const inventoryByType = [];
            
            inventorySnapshot.forEach(doc => {
                const item = doc.data();
                const value = (item.crates || 0) * (item.pricePerCrate || 300);
                totalValue += value;
                totalCrates += item.crates || 0;
                totalPieces += item.pieces || 0;
                
                inventoryByType.push({
                    type: item.eggType,
                    crates: item.crates || 0,
                    pieces: item.pieces || 0,
                    value: value
                });
            });
            
            // Update stats
            document.getElementById('reportStats').innerHTML = `
                <div class="stat-card" style="border-top-color: #2196F3">
                    <h3>Total Value</h3>
                    <div class="value">₹${totalValue.toFixed(2)}</div>
                    <i class="fas fa-rupee-sign" style="color: #2196F3; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #4CAF50">
                    <h3>Total Crates</h3>
                    <div class="value">${totalCrates}</div>
                    <i class="fas fa-box" style="color: #4CAF50; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #FF9800">
                    <h3>Total Pieces</h3>
                    <div class="value">${totalPieces}</div>
                    <i class="fas fa-egg" style="color: #FF9800; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #9C27B0">
                    <h3>Egg Types</h3>
                    <div class="value">${inventoryByType.length}</div>
                    <i class="fas fa-tags" style="color: #9C27B0; margin-top: 10px; font-size: 24px;"></i>
                </div>
            `;
            
            // Prepare chart data
            const chartLabels = inventoryByType.map(item => item.type);
            const chartData = inventoryByType.map(item => item.value);
            
            this.renderChart(chartLabels, chartData, 'Inventory Value by Type');
            
            // Render table
            this.renderInventoryTable(inventoryByType);
            
        } catch (error) {
            console.error('Error loading inventory report:', error);
            toastr.error('Failed to load inventory report');
        }
    }

    static async loadCustomerReport(period) {
        const { startDate, endDate } = this.getDateRange(period);
        
        try {
            // Get customer data
            const customersSnapshot = await db.collection('customers')
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            // Get sales in period for customer analysis
            const salesSnapshot = await db.collection('sales')
                .where('timestamp', '>=', startDate)
                .where('timestamp', '<=', endDate)
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            let totalCustomers = customersSnapshot.size;
            let activeCustomers = 0;
            let newCustomers = 0;
            let totalDebt = 0;
            
            const customerSales = {};
            const customerTypes = {};
            
            // Process customers
            customersSnapshot.forEach(doc => {
                const customer = doc.data();
                if (customer.active !== false) activeCustomers++;
                
                // Check if new customer in period
                if (customer.createdAt && customer.createdAt.toDate() >= startDate) {
                    newCustomers++;
                }
                
                totalDebt += customer.currentDebt || 0;
                
                // Count customer types
                const type = customer.customerType || 'retail';
                customerTypes[type] = (customerTypes[type] || 0) + 1;
            });
            
            // Process sales to calculate customer metrics
            salesSnapshot.forEach(doc => {
                const sale = doc.data();
                if (sale.customerId) {
                    customerSales[sale.customerId] = (customerSales[sale.customerId] || 0) + (sale.totalAmount || 0);
                }
            });
            
            // Find top customers
            const topCustomers = customersSnapshot.docs
                .map(doc => {
                    const customer = doc.data();
                    return {
                        id: doc.id,
                        name: customer.name,
                        purchases: customer.totalPurchases || 0,
                        spent: customer.totalSpent || 0,
                        debt: customer.currentDebt || 0,
                        salesThisPeriod: customerSales[doc.id] || 0
                    };
                })
                .sort((a, b) => b.spent - a.spent)
                .slice(0, 10);
            
            // Update stats
            document.getElementById('reportStats').innerHTML = `
                <div class="stat-card" style="border-top-color: #2196F3">
                    <h3>Total Customers</h3>
                    <div class="value">${totalCustomers}</div>
                    <i class="fas fa-users" style="color: #2196F3; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #4CAF50">
                    <h3>Active Customers</h3>
                    <div class="value">${activeCustomers}</div>
                    <i class="fas fa-user-check" style="color: #4CAF50; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #FF9800">
                    <h3>New Customers</h3>
                    <div class="value">${newCustomers}</div>
                    <i class="fas fa-user-plus" style="color: #FF9800; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #F44336">
                    <h3>Total Debt</h3>
                    <div class="value">₹${totalDebt.toFixed(2)}</div>
                    <i class="fas fa-money-bill-wave" style="color: #F44336; margin-top: 10px; font-size: 24px;"></i>
                </div>
            `;
            
            // Prepare chart data - Customer Types
            const chartLabels = Object.keys(customerTypes);
            const chartData = Object.values(customerTypes);
            
            this.renderChart(chartLabels, chartData, 'Customer Distribution by Type');
            
            // Render top customers table
            this.renderCustomerTable(topCustomers);
            
        } catch (error) {
            console.error('Error loading customer report:', error);
            toastr.error('Failed to load customer report');
        }
    }

    static async loadProfitReport(period) {
        const { startDate, endDate } = this.getDateRange(period);
        
        try {
            // Get sales data
            const salesSnapshot = await db.collection('sales')
                .where('timestamp', '>=', startDate)
                .where('timestamp', '<=', endDate)
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            // Get expenses data
            const expensesSnapshot = await db.collection('expenses')
                .where('timestamp', '>=', startDate)
                .where('timestamp', '<=', endDate)
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            // Get purchase data (cost of goods sold)
            const purchasesSnapshot = await db.collection('purchases')
                .where('timestamp', '>=', startDate)
                .where('timestamp', '<=', endDate)
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            let totalRevenue = 0;
            let totalExpenses = 0;
            let totalCOGS = 0; // Cost of Goods Sold
            let grossProfit = 0;
            let netProfit = 0;
            
            // Calculate revenue
            salesSnapshot.forEach(doc => {
                totalRevenue += doc.data().totalAmount || 0;
            });
            
            // Calculate expenses
            expensesSnapshot.forEach(doc => {
                totalExpenses += doc.data().amount || 0;
            });
            
            // Calculate COGS
            purchasesSnapshot.forEach(doc => {
                const purchase = doc.data();
                if (purchase.type === 'stock_in') {
                    totalCOGS += purchase.purchaseCost || 0;
                }
            });
            
            grossProfit = totalRevenue - totalCOGS;
            netProfit = grossProfit - totalExpenses;
            
            const profitMargin = totalRevenue > 0 ? (netProfit / totalRevenue) * 100 : 0;
            
            // Update stats
            document.getElementById('reportStats').innerHTML = `
                <div class="stat-card" style="border-top-color: #4CAF50">
                    <h3>Total Revenue</h3>
                    <div class="value">₹${totalRevenue.toFixed(2)}</div>
                    <i class="fas fa-money-bill-wave" style="color: #4CAF50; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #2196F3">
                    <h3>Gross Profit</h3>
                    <div class="value">₹${grossProfit.toFixed(2)}</div>
                    <i class="fas fa-chart-line" style="color: #2196F3; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #FF9800">
                    <h3>Net Profit</h3>
                    <div class="value">₹${netProfit.toFixed(2)}</div>
                    <i class="fas fa-coins" style="color: #FF9800; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: ${profitMargin >= 0 ? '#4CAF50' : '#F44336'}">
                    <h3>Profit Margin</h3>
                    <div class="value">${profitMargin.toFixed(1)}%</div>
                    <i class="fas fa-percentage" style="color: ${profitMargin >= 0 ? '#4CAF50' : '#F44336'}; margin-top: 10px; font-size: 24px;"></i>
                </div>
            `;
            
            // Prepare chart data - Profit Breakdown
            const chartLabels = ['Revenue', 'COGS', 'Expenses', 'Net Profit'];
            const chartData = [totalRevenue, totalCOGS, totalExpenses, netProfit];
            const chartColors = ['#4CAF50', '#FF9800', '#F44336', '#2196F3'];
            
            this.renderProfitChart(chartLabels, chartData, chartColors);
            
            // Get expense breakdown
            const expenseByType = {};
            expensesSnapshot.forEach(doc => {
                const expense = doc.data();
                const type = expense.type || 'other';
                expenseByType[type] = (expenseByType[type] || 0) + (expense.amount || 0);
            });
            
            // Render detailed table
            this.renderProfitTable({
                revenue: totalRevenue,
                cogs: totalCOGS,
                grossProfit: grossProfit,
                expenses: totalExpenses,
                netProfit: netProfit,
                expenseBreakdown: expenseByType
            });
            
        } catch (error) {
            console.error('Error loading profit report:', error);
            toastr.error('Failed to load profit report');
        }
    }

    static renderChart(labels = [], data = [], title = 'Report Chart') {
        // Destroy existing chart if it exists
        if (this.currentChart) {
            this.currentChart.destroy();
        }
        
        const ctx = document.getElementById('reportChart').getContext('2d');
        const chartType = document.getElementById('chartType').value;
        
        // Prepare data
        const chartData = {
            labels: labels,
            datasets: [{
                label: title,
                data: data,
                backgroundColor: this.getChartColors(data.length, chartType),
                borderColor: this.getChartColors(data.length, chartType).map(color => 
                    color.replace('0.2', '1')),
                borderWidth: 2
            }]
        };
        
        const options = {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    position: 'top',
                },
                title: {
                    display: true,
                    text: title
                }
            },
            scales: chartType === 'bar' || chartType === 'line' ? {
                y: {
                    beginAtZero: true,
                    ticks: {
                        callback: function(value) {
                            return '₹' + value;
                        }
                    }
                }
            } : {}
        };
        
        // Create new chart
        this.currentChart = new Chart(ctx, {
            type: chartType,
            data: chartData,
            options: options
        });
    }

    static renderProfitChart(labels, data, colors) {
        if (this.currentChart) {
            this.currentChart.destroy();
        }
        
        const ctx = document.getElementById('reportChart').getContext('2d');
        
        const chartData = {
            labels: labels,
            datasets: [{
                label: 'Amount (₹)',
                data: data,
                backgroundColor: colors.map(color => color + '80'),
                borderColor: colors,
                borderWidth: 2
            }]
        };
        
        this.currentChart = new Chart(ctx, {
            type: 'bar',
            data: chartData,
            options: {
                responsive: true,
                maintainAspectRatio: false,
                plugins: {
                    legend: {
                        display: false
                    },
                    title: {
                        display: true,
                        text: 'Profit & Loss Breakdown'
                    }
                },
                scales: {
                    y: {
                        beginAtZero: true,
                        ticks: {
                            callback: function(value) {
                                return '₹' + value;
                            }
                        }
                    }
                }
            }
        });
    }

    static getChartColors(count, chartType) {
        if (chartType === 'pie' || chartType === 'doughnut') {
            return [
                '#FF6384', '#36A2EB', '#FFCE56', '#4BC0C0', 
                '#9966FF', '#FF9F40', '#8AC926', '#1982C4',
                '#6A4C93', '#FF595E'
            ].slice(0, count);
        }
        
        // For bar/line charts
        return Array(count).fill('#FFD70080');
    }

    static renderSalesTable(sales) {
        const tableContainer = document.getElementById('reportTable');
        
        if (sales.length === 0) {
            tableContainer.innerHTML = '<p>No sales data found for the selected period.</p>';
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
                        <th>Staff</th>
                    </tr>
                </thead>
                <tbody>
        `;
        
        sales.forEach(sale => {
            tableHTML += `
                <tr>
                    <td>${sale.date}</td>
                    <td>${sale.customer}</td>
                    <td>${sale.type}</td>
                    <td>${sale.quantity}</td>
                    <td>₹${sale.amount.toFixed(2)}</td>
                    <td>${sale.staff}</td>
                </tr>
            `;
        });
        
        tableHTML += '</tbody></table>';
        tableContainer.innerHTML = tableHTML;
    }

    static renderInventoryTable(inventory) {
        const tableContainer = document.getElementById('reportTable');
        
        let tableHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Egg Type</th>
                        <th>Crates</th>
                        <th>Pieces</th>
                        <th>Price/Crate</th>
                        <th>Total Value</th>
                    </tr>
                </thead>
                <tbody>
        `;
        
        inventory.forEach(item => {
            const pricePerCrate = 300; // Default price
            tableHTML += `
                <tr>
                    <td>${item.type}</td>
                    <td>${item.crates}</td>
                    <td>${item.pieces}</td>
                    <td>₹${pricePerCrate}</td>
                    <td>₹${item.value.toFixed(2)}</td>
                </tr>
            `;
        });
        
        tableHTML += '</tbody></table>';
        tableContainer.innerHTML = tableHTML;
    }

    static renderCustomerTable(customers) {
        const tableContainer = document.getElementById('reportTable');
        
        let tableHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Customer Name</th>
                        <th>Total Purchases</th>
                        <th>Total Spent</th>
                        <th>Current Debt</th>
                        <th>Sales This Period</th>
                    </tr>
                </thead>
                <tbody>
        `;
        
        customers.forEach(customer => {
            tableHTML += `
                <tr>
                    <td>${customer.name}</td>
                    <td>${customer.purchases}</td>
                    <td>₹${customer.spent.toFixed(2)}</td>
                    <td style="color: ${customer.debt > 0 ? '#F44336' : '#4CAF50'}">
                        ₹${customer.debt.toFixed(2)}
                    </td>
                    <td>₹${customer.salesThisPeriod.toFixed(2)}</td>
                </tr>
            `;
        });
        
        tableHTML += '</tbody></table>';
        tableContainer.innerHTML = tableHTML;
    }

    static renderProfitTable(data) {
        const tableContainer = document.getElementById('reportTable');
        
        let tableHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Item</th>
                        <th>Amount (₹)</th>
                        <th>Percentage</th>
                    </tr>
                </thead>
                <tbody>
                    <tr style="font-weight: bold; background-color: #E8F5E9;">
                        <td>Total Revenue</td>
                        <td>₹${data.revenue.toFixed(2)}</td>
                        <td>100.0%</td>
                    </tr>
                    <tr>
                        <td style="padding-left: 20px;">- Cost of Goods Sold</td>
                        <td>₹${data.cogs.toFixed(2)}</td>
                        <td>${((data.cogs / data.revenue) * 100 || 0).toFixed(1)}%</td>
                    </tr>
                    <tr style="font-weight: bold; background-color: #E3F2FD;">
                        <td>Gross Profit</td>
                        <td>₹${data.grossProfit.toFixed(2)}</td>
                        <td>${((data.grossProfit / data.revenue) * 100 || 0).toFixed(1)}%</td>
                    </tr>
        `;
        
        // Add expense breakdown
        Object.entries(data.expenseBreakdown).forEach(([type, amount]) => {
            tableHTML += `
                <tr>
                    <td style="padding-left: 20px;">- ${type.charAt(0).toUpperCase() + type.slice(1)} Expenses</td>
                    <td>₹${amount.toFixed(2)}</td>
                    <td>${((amount / data.revenue) * 100 || 0).toFixed(1)}%</td>
                </tr>
            `;
        });
        
        tableHTML += `
                    <tr style="font-weight: bold; background-color: #FFF8E1;">
                        <td>Total Expenses</td>
                        <td>₹${data.expenses.toFixed(2)}</td>
                        <td>${((data.expenses / data.revenue) * 100 || 0).toFixed(1)}%</td>
                    </tr>
                    <tr style="font-weight: bold; background-color: ${data.netProfit >= 0 ? '#E8F5E9' : '#FFEBEE'}; color: ${data.netProfit >= 0 ? '#2E7D32' : '#C62828'}">
                        <td>Net Profit</td>
                        <td>₹${data.netProfit.toFixed(2)}</td>
                        <td>${((data.netProfit / data.revenue) * 100 || 0).toFixed(1)}%</td>
                    </tr>
                </tbody>
            </table>
        `;
        
        tableContainer.innerHTML = tableHTML;
    }

    static async exportReport() {
        try {
            const reportType = document.getElementById('reportType').value;
            const period = document.getElementById('reportPeriod').value;
            const title = `${this.getReportTypeName(reportType)} - ${this.getPeriodName(period)}`;
            
            // Get table data
            const table = document.querySelector('#reportTable table');
            if (!table) {
                toastr.error('No data to export');
                return;
            }
            
            // Convert table to CSV
            let csv = title + '\n\n';
            const rows = table.querySelectorAll('tr');
            
            rows.forEach(row => {
                const cols = row.querySelectorAll('td, th');
                const rowData = [];
                
                cols.forEach(col => {
                    rowData.push(`"${col.textContent.trim().replace(/"/g, '""')}"`);
                });
                
                csv += rowData.join(',') + '\n';
            });
            
            // Create download link
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `${title.toLowerCase().replace(/ /g, '_')}_${new Date().toISOString().split('T')[0]}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            
            toastr.success('Report exported successfully!');
            
        } catch (error) {
            console.error('Error exporting report:', error);
            toastr.error('Failed to export report');
        }
    }

    static printReport() {
        const printContent = `
            <html>
                <head>
                    <title>EggBiz Pro Report</title>
                    <style>
                        body { font-family: Arial, sans-serif; padding: 20px; }
                        h1 { color: #333; }
                        table { width: 100%; border-collapse: collapse; margin: 20px 0; }
                        th, td { border: 1px solid #ddd; padding: 8px; text-align: left; }
                        th { background-color: #f5f5f5; }
                        .stats { display: grid; grid-template-columns: repeat(4, 1fr); gap: 15px; margin: 20px 0; }
                        .stat-card { border: 1px solid #ddd; padding: 15px; text-align: center; }
                        .chart-container { text-align: center; margin: 20px 0; }
                    </style>
                </head>
                <body>
                    <h1>${document.getElementById('reportTitle').textContent}</h1>
                    <div class="stats">
                        ${document.getElementById('reportStats').innerHTML}
                    </div>
                    <div class="chart-container">
                        <h3>Chart</h3>
                        <img src="${document.getElementById('reportChart').toDataURL()}" style="max-width: 100%;">
                    </div>
                    ${document.getElementById('reportTable').innerHTML}
                    <p style="text-align: center; margin-top: 30px; color: #666;">
                        Generated on ${new Date().toLocaleString()} by ${authManager.userData?.name || 'System'}
                    </p>
                </body>
            </html>
        `;
        
        const printWindow = window.open('', '_blank');
        printWindow.document.write(printContent);
        printWindow.document.close();
        printWindow.focus();
        setTimeout(() => {
            printWindow.print();
            printWindow.close();
        }, 250);
    }

    static async loadExpensesReport(period) {
        const { startDate, endDate } = this.getDateRange(period);
        
        try {
            const expensesSnapshot = await db.collection('expenses')
                .where('timestamp', '>=', startDate)
                .where('timestamp', '<=', endDate)
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            let totalExpenses = 0;
            let expenseCount = 0;
            const expensesByType = {};
            const expensesByDay = {};
            
            expensesSnapshot.forEach(doc => {
                const expense = doc.data();
                totalExpenses += expense.amount || 0;
                expenseCount++;
                
                // Group by type
                const type = expense.type || 'other';
                expensesByType[type] = (expensesByType[type] || 0) + (expense.amount || 0);
                
                // Group by day
                const expenseDate = expense.timestamp ? 
                    new Date(expense.timestamp.toDate()).toLocaleDateString() : 'Unknown';
                expensesByDay[expenseDate] = (expensesByDay[expenseDate] || 0) + (expense.amount || 0);
            });
            
            const avgExpense = expenseCount > 0 ? totalExpenses / expenseCount : 0;
            
            // Update stats
            document.getElementById('reportStats').innerHTML = `
                <div class="stat-card" style="border-top-color: #F44336">
                    <h3>Total Expenses</h3>
                    <div class="value">₹${totalExpenses.toFixed(2)}</div>
                    <i class="fas fa-money-bill-wave" style="color: #F44336; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #2196F3">
                    <h3>Expense Count</h3>
                    <div class="value">${expenseCount}</div>
                    <i class="fas fa-receipt" style="color: #2196F3; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #FF9800">
                    <h3>Avg. Expense</h3>
                    <div class="value">₹${avgExpense.toFixed(2)}</div>
                    <i class="fas fa-chart-line" style="color: #FF9800; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #9C27B0">
                    <h3>Expense Types</h3>
                    <div class="value">${Object.keys(expensesByType).length}</div>
                    <i class="fas fa-tags" style="color: #9C27B0; margin-top: 10px; font-size: 24px;"></i>
                </div>
            `;
            
            // Prepare chart data
            const chartLabels = Object.keys(expensesByType);
            const chartData = Object.values(expensesByType);
            
            this.renderChart(chartLabels, chartData, 'Expenses by Type');
            
            // Prepare table data
            const tableData = expensesSnapshot.docs.map(doc => {
                const expense = doc.data();
                const date = expense.timestamp ? 
                    new Date(expense.timestamp.toDate()).toLocaleDateString() : 'N/A';
                return {
                    id: doc.id,
                    date: date,
                    type: expense.type,
                    amount: expense.amount || 0,
                    description: expense.description || 'No description',
                    recordedBy: expense.recordedByName || 'Unknown'
                };
            });
            
            this.renderExpensesTable(tableData);
            
        } catch (error) {
            console.error('Error loading expenses report:', error);
            toastr.error('Failed to load expenses report');
        }
    }

    static renderExpensesTable(expenses) {
        const tableContainer = document.getElementById('reportTable');
        
        if (expenses.length === 0) {
            tableContainer.innerHTML = '<p>No expenses data found for the selected period.</p>';
            return;
        }
        
        let tableHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Date</th>
                        <th>Type</th>
                        <th>Amount</th>
                        <th>Description</th>
                        <th>Recorded By</th>
                    </tr>
                </thead>
                <tbody>
        `;
        
        expenses.forEach(expense => {
            tableHTML += `
                <tr>
                    <td>${expense.date}</td>
                    <td>${expense.type}</td>
                    <td>₹${expense.amount.toFixed(2)}</td>
                    <td>${expense.description}</td>
                    <td>${expense.recordedBy}</td>
                </tr>
            `;
        });
        
        tableHTML += '</tbody></table>';
        tableContainer.innerHTML = tableHTML;
    }

    static async loadPerformanceReport(period) {
        const { startDate, endDate } = this.getDateRange(period);
        
        try {
            // Get sales data grouped by staff
            const salesSnapshot = await db.collection('sales')
                .where('timestamp', '>=', startDate)
                .where('timestamp', '<=', endDate)
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            // Get all staff members
            const usersSnapshot = await db.collection('users')
                .where('branch', '==', authManager.userData.branch || 'main')
                .where('role', 'in', ['sales', 'manager'])
                .get();
            
            const performanceData = {};
            const staffList = {};
            
            // Initialize staff list
            usersSnapshot.forEach(doc => {
                const user = doc.data();
                staffList[doc.id] = user.name;
                performanceData[user.name] = {
                    salesCount: 0,
                    totalSales: 0,
                    avgSale: 0,
                    customers: new Set(),
                    products: {}
                };
            });
            
            // Process sales data
            salesSnapshot.forEach(doc => {
                const sale = doc.data();
                const staffName = sale.userName || 'Unknown';
                
                if (!performanceData[staffName]) {
                    performanceData[staffName] = {
                        salesCount: 0,
                        totalSales: 0,
                        avgSale: 0,
                        customers: new Set(),
                        products: {}
                    };
                }
                
                performanceData[staffName].salesCount++;
                performanceData[staffName].totalSales += sale.totalAmount || 0;
                
                if (sale.customerId) {
                    performanceData[staffName].customers.add(sale.customerId);
                }
                
                // Track products sold
                const productType = sale.eggType || 'standard';
                performanceData[staffName].products[productType] = 
                    (performanceData[staffName].products[productType] || 0) + (sale.totalAmount || 0);
            });
            
            // Calculate averages
            Object.keys(performanceData).forEach(staff => {
                const data = performanceData[staff];
                data.avgSale = data.salesCount > 0 ? data.totalSales / data.salesCount : 0;
                data.uniqueCustomers = data.customers.size;
            });
            
            // Convert to array for sorting
            const performanceArray = Object.entries(performanceData)
                .map(([name, data]) => ({
                    name,
                    ...data,
                    products: Object.entries(data.products)
                        .sort((a, b) => b[1] - a[1])
                        .slice(0, 3) // Top 3 products
                }))
                .sort((a, b) => b.totalSales - a.totalSales);
            
            // Calculate totals
            const totalSales = performanceArray.reduce((sum, staff) => sum + staff.totalSales, 0);
            const totalTransactions = performanceArray.reduce((sum, staff) => sum + staff.salesCount, 0);
            
            // Update stats
            document.getElementById('reportStats').innerHTML = `
                <div class="stat-card" style="border-top-color: #4CAF50">
                    <h3>Total Team Sales</h3>
                    <div class="value">₹${totalSales.toFixed(2)}</div>
                    <i class="fas fa-users" style="color: #4CAF50; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #2196F3">
                    <h3>Total Transactions</h3>
                    <div class="value">${totalTransactions}</div>
                    <i class="fas fa-receipt" style="color: #2196F3; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #FF9800">
                    <h3>Staff Members</h3>
                    <div class="value">${performanceArray.length}</div>
                    <i class="fas fa-user-tie" style="color: #FF9800; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #9C27B0">
                    <h3>Avg. Sale/Staff</h3>
                    <div class="value">₹${(totalSales / (performanceArray.length || 1)).toFixed(2)}</div>
                    <i class="fas fa-chart-bar" style="color: #9C27B0; margin-top: 10px; font-size: 24px;"></i>
                </div>
            `;
            
            // Prepare chart data
            const chartLabels = performanceArray.map(staff => staff.name);
            const chartData = performanceArray.map(staff => staff.totalSales);
            
            this.renderChart(chartLabels, chartData, 'Sales Performance by Staff');
            
            // Render performance table
            this.renderPerformanceTable(performanceArray);
            
        } catch (error) {
            console.error('Error loading performance report:', error);
            toastr.error('Failed to load performance report');
        }
    }

    static renderPerformanceTable(performanceData) {
        const tableContainer = document.getElementById('reportTable');
        
        if (performanceData.length === 0) {
            tableContainer.innerHTML = '<p>No performance data found for the selected period.</p>';
            return;
        }
        
        let tableHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Staff Member</th>
                        <th>Total Sales</th>
                        <th>Transactions</th>
                        <th>Avg. Sale</th>
                        <th>Unique Customers</th>
                        <th>Top Products</th>
                    </tr>
                </thead>
                <tbody>
        `;
        
        performanceData.forEach(staff => {
            const topProducts = staff.products.map(([product, amount]) => 
                `${product}: ₹${amount.toFixed(2)}`
            ).join('<br>');
            
            tableHTML += `
                <tr>
                    <td><strong>${staff.name}</strong></td>
                    <td>₹${staff.totalSales.toFixed(2)}</td>
                    <td>${staff.salesCount}</td>
                    <td>₹${staff.avgSale.toFixed(2)}</td>
                    <td>${staff.uniqueCustomers}</td>
                    <td>${topProducts || 'N/A'}</td>
                </tr>
            `;
        });
        
        tableHTML += '</tbody></table>';
        tableContainer.innerHTML = tableHTML;
    }
}