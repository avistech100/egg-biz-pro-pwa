class ReportsModule {
    static async loadReportsModule() {
        const mainContent = document.getElementById('mainContent');
        
        mainContent.innerHTML = `
            <h2 class="page-title">Reports</h2>
            
            <div style="display: flex; gap: 15px; margin-bottom: 20px; flex-wrap: wrap;">
                <button class="btn btn-primary" onclick="ReportsModule.loadProfitReport()">
                    <i class="fas fa-chart-line"></i> Profit & Loss
                </button>
                <button class="btn" onclick="ReportsModule.loadSalesReport()">
                    <i class="fas fa-shopping-cart"></i> Sales Report
                </button>
                <button class="btn" onclick="ReportsModule.loadInventoryReport()">
                    <i class="fas fa-box"></i> Inventory Report
                </button>
            </div>
            
            <div id="reportContainer">
                <!-- Report content will be loaded here -->
            </div>
        `;
        
        // 默认加载利润报告
        await this.loadProfitReport();
    }

    static async loadProfitReport() {
        const reportContainer = document.getElementById('reportContainer');
        
        reportContainer.innerHTML = `
            <div style="background: white; border-radius: 10px; padding: 20px; margin-bottom: 20px;">
                <h3 style="margin-bottom: 20px;">Profit & Loss Report</h3>
                
                <div style="display: flex; gap: 15px; margin-bottom: 20px; flex-wrap: wrap;">
                    <div>
                        <label>Date Range</label>
                        <select id="profitDateRange" class="form-control" onchange="ReportsModule.updateProfitReport()">
                            <option value="today">Today</option>
                            <option value="week">Last 7 Days</option>
                            <option value="month">This Month</option>
                            <option value="quarter">Last 3 Months</option>
                            <option value="year">This Year</option>
                            <option value="all">All Time</option>
                            <option value="custom">Custom Range</option>
                        </select>
                    </div>
                    
                    <div id="customDateRange" style="display: none;">
                        <div style="display: flex; gap: 10px;">
                            <div>
                                <label>From</label>
                                <input type="date" id="profitFromDate" class="form-control" 
                                       value="${new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0]}">
                            </div>
                            <div>
                                <label>To</label>
                                <input type="date" id="profitToDate" class="form-control" 
                                       value="${new Date().toISOString().split('T')[0]}">
                            </div>
                            <div style="align-self: flex-end;">
                                <button class="btn btn-primary" onclick="ReportsModule.updateProfitReport()">
                                    Apply
                                </button>
                            </div>
                        </div>
                    </div>
                    
                    <div style="margin-left: auto; align-self: flex-end;">
                        <button class="btn" onclick="ReportsModule.exportProfitReport()">
                            <i class="fas fa-download"></i> Export
                        </button>
                    </div>
                </div>
                
                <div id="profitStats" class="stats-cards" style="margin-bottom: 30px;">
                    <!-- Profit stats will be loaded here -->
                </div>
                
                <div id="profitDetails">
                    <!-- Profit details will be loaded here -->
                </div>
            </div>
        `;
        
        // 绑定日期范围变化事件
        document.getElementById('profitDateRange').addEventListener('change', function() {
            document.getElementById('customDateRange').style.display = 
                this.value === 'custom' ? 'block' : 'none';
        });
        
        await this.updateProfitReport();
    }

    static async updateProfitReport() {
        const dateRange = document.getElementById('profitDateRange').value;
        let startDate, endDate;
        
        const now = new Date();
        
        switch(dateRange) {
            case 'today':
                startDate = new Date();
                startDate.setHours(0, 0, 0, 0);
                endDate = new Date();
                endDate.setHours(23, 59, 59, 999);
                break;
            case 'week':
                startDate = new Date();
                startDate.setDate(startDate.getDate() - 7);
                endDate = new Date();
                break;
            case 'month':
                startDate = new Date();
                startDate.setMonth(startDate.getMonth() - 1);
                endDate = new Date();
                break;
            case 'quarter':
                startDate = new Date();
                startDate.setMonth(startDate.getMonth() - 3);
                endDate = new Date();
                break;
            case 'year':
                startDate = new Date();
                startDate.setFullYear(startDate.getFullYear() - 1);
                endDate = new Date();
                break;
            case 'custom':
                startDate = new Date(document.getElementById('profitFromDate').value);
                endDate = new Date(document.getElementById('profitToDate').value);
                endDate.setHours(23, 59, 59, 999);
                break;
            case 'all':
            default:
                startDate = new Date(0); // 最早日期
                endDate = new Date();
                break;
        }
        
        await this.calculateProfit(startDate, endDate);
    }

    static async calculateProfit(startDate, endDate) {
        const profitStats = document.getElementById('profitStats');
        const profitDetails = document.getElementById('profitDetails');
        
        try {
            // 1. 获取销售数据
            let salesQuery = db.collection('sales')
                .where('branch', '==', 'main')
                .where('timestamp', '>=', startDate)
                .where('timestamp', '<=', endDate);
            
            // 根据用户角色筛选
            if (authManager.userRole === 'sales') {
                salesQuery = salesQuery.where('user_id', '==', authManager.currentUser.uid);
            } else if (authManager.userRole === 'manager') {
                // 经理可以看到其下属的销售
                // 注意：这需要用户关系数据，简化版中经理可以看到所有销售
            }
            
            const salesSnapshot = await salesQuery.get();
            
            // 2. 获取费用数据
            const expensesSnapshot = await db.collection('expenses')
                .where('branch', '==', 'main')
                .where('timestamp', '>=', startDate)
                .where('timestamp', '<=', endDate)
                .get();
            
            // 3. 获取库存采购数据（用于计算总花费）
            const stockLayersSnapshot = await db.collection('stock_layers')
                .where('branch', '==', 'main')
                .where('status', '==', 'active')
                .where('timestamp', '>=', startDate)
                .where('timestamp', '<=', endDate)
                .get();
            
            // 4. 计算各项指标
            let totalRevenue = 0;
            let totalCogs = 0;
            let totalProfit = 0;
            let totalExpenses = 0;
            let totalStockCost = 0;
            
            // 销售额和COGS
            salesSnapshot.forEach(doc => {
                const sale = doc.data();
                totalRevenue += sale.total_amount || 0;
                totalCogs += sale.cogs || 0;
                totalProfit += sale.profit || 0;
            });
            
            // 费用
            expensesSnapshot.forEach(doc => {
                const expense = doc.data();
                totalExpenses += expense.amount || 0;
            });
            
            // 库存采购成本
            stockLayersSnapshot.forEach(doc => {
                const layer = doc.data();
                totalStockCost += layer.total_cost || 0;
            });
            
            // 5. 计算最终利润
            const netProfit = totalProfit - totalExpenses;
            const finalTotalProfit = totalRevenue - (totalCogs + totalExpenses);
            
            // 6. 显示统计卡片
            profitStats.innerHTML = `
                <div class="stat-card" style="border-top-color: #4CAF50">
                    <h3>Total Revenue</h3>
                    <div class="value">${authManager.formatCurrency(totalRevenue)}</div>
                    <i class="fas fa-money-bill-wave" style="color: #4CAF50; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #F44336">
                    <h3>Total COGS</h3>
                    <div class="value">${authManager.formatCurrency(totalCogs)}</div>
                    <i class="fas fa-box" style="color: #F44336; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #FF9800">
                    <h3>Total Expenses</h3>
                    <div class="value">${authManager.formatCurrency(totalExpenses)}</div>
                    <i class="fas fa-money-bill" style="color: #FF9800; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #2196F3">
                    <h3>Gross Profit</h3>
                    <div class="value">${authManager.formatCurrency(totalProfit)}</div>
                    <i class="fas fa-chart-line" style="color: #2196F3; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #9C27B0">
                    <h3>Net Profit</h3>
                    <div class="value" style="color: ${netProfit >= 0 ? '#4CAF50' : '#F44336'}">
                        ${authManager.formatCurrency(netProfit)}
                    </div>
                    <i class="fas fa-calculator" style="color: #9C27B0; margin-top: 10px; font-size: 24px;"></i>
                </div>
            `;
            
            // 7. 显示详细报告
            profitDetails.innerHTML = `
                <div style="background: #f9f9f9; border-radius: 8px; padding: 20px; margin-top: 20px;">
                    <h4 style="margin-bottom: 15px;">Profit & Loss Summary</h4>
                    
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px;">
                        <div>
                            <h5>Revenue Breakdown</h5>
                            <table style="width: 100%;">
                                <tr>
                                    <td>Total Sales Revenue:</td>
                                    <td style="text-align: right;">${authManager.formatCurrency(totalRevenue)}</td>
                                </tr>
                                <tr style="border-top: 1px solid #eee;">
                                    <td><strong>Total Revenue:</strong></td>
                                    <td style="text-align: right; font-weight: bold;">${authManager.formatCurrency(totalRevenue)}</td>
                                </tr>
                            </table>
                        </div>
                        
                        <div>
                            <h5>Cost Breakdown</h5>
                            <table style="width: 100%;">
                                <tr>
                                    <td>Cost of Goods Sold (COGS):</td>
                                    <td style="text-align: right;">${authManager.formatCurrency(totalCogs)}</td>
                                </tr>
                                <tr>
                                    <td>Operating Expenses:</td>
                                    <td style="text-align: right;">${authManager.formatCurrency(totalExpenses)}</td>
                                </tr>
                                <tr style="border-top: 1px solid #eee;">
                                    <td><strong>Total Costs:</strong></td>
                                    <td style="text-align: right; font-weight: bold;">${authManager.formatCurrency(totalCogs + totalExpenses)}</td>
                                </tr>
                            </table>
                        </div>
                    </div>
                    
                    <div style="margin-top: 30px; padding: 20px; background: white; border-radius: 8px; border: 2px solid ${netProfit >= 0 ? '#4CAF50' : '#F44336'};">
                        <h4 style="margin-bottom: 10px; color: ${netProfit >= 0 ? '#4CAF50' : '#F44336'}">
                            FINAL PROFIT CALCULATION
                        </h4>
                        <div style="font-size: 18px;">
                            <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                                <span>Total Revenue:</span>
                                <span>${authManager.formatCurrency(totalRevenue)}</span>
                            </div>
                            <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                                <span>Less: Total COGS:</span>
                                <span>${authManager.formatCurrency(totalCogs)}</span>
                            </div>
                            <div style="display: flex; justify-content: space-between; margin-bottom: 10px;">
                                <span>Less: Total Expenses:</span>
                                <span>${authManager.formatCurrency(totalExpenses)}</span>
                            </div>
                            <div style="display: flex; justify-content: space-between; margin-bottom: 10px; padding-top: 10px; border-top: 2px solid #333;">
                                <strong>Net Profit:</strong>
                                <strong style="color: ${netProfit >= 0 ? '#4CAF50' : '#F44336'}">
                                    ${authManager.formatCurrency(netProfit)}
                                </strong>
                            </div>
                        </div>
                    </div>
                    
                    <div style="margin-top: 20px; font-size: 14px; color: #666;">
                        <p><strong>Period:</strong> ${startDate.toLocaleDateString()} to ${endDate.toLocaleDateString()}</p>
                        <p><strong>Report Generated:</strong> ${new Date().toLocaleString()}</p>
                        <p><strong>Generated By:</strong> ${authManager.userData.name} (${authManager.userRole})</p>
                    </div>
                </div>
            `;
            
        } catch (error) {
            console.error('Error calculating profit:', error);
            profitStats.innerHTML = '<p>Error loading profit data</p>';
            profitDetails.innerHTML = '<p>Error loading profit details</p>';
        }
    }

    static async exportProfitReport() {
        try {
            // 获取当前报告数据
            const profitStats = document.getElementById('profitStats');
            const profitDetails = document.getElementById('profitDetails');
            
            // 创建报告内容
            let report = 'PROFIT & LOSS REPORT\n';
            report += `Generated: ${new Date().toLocaleString()}\n`;
            report += `Generated By: ${authManager.userData.name}\n`;
            report += `Period: ${document.getElementById('profitDateRange').value}\n\n`;
            
            // 添加统计摘要
            report += 'SUMMARY\n';
            const statsElements = profitStats.querySelectorAll('.stat-card');
            statsElements.forEach(card => {
                const title = card.querySelector('h3')?.textContent || '';
                const value = card.querySelector('.value')?.textContent || '';
                report += `${title},${value}\n`;
            });
            
            // 添加详细计算
            report += '\nDETAILED CALCULATION\n';
            
            // 这里可以添加更详细的数据导出
            // 暂时导出为简单格式
            
            // 创建下载链接
            const blob = new Blob([report], { type: 'text/plain' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `profit_report_${new Date().toISOString().split('T')[0]}.txt`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            
            toastr.success('Profit report exported successfully!');
            
        } catch (error) {
            console.error('Error exporting profit report:', error);
            toastr.error('Failed to export report');
        }
    }

    static async loadSalesReport() {
        const reportContainer = document.getElementById('reportContainer');
        
        reportContainer.innerHTML = `
            <div style="background: white; border-radius: 10px; padding: 20px;">
                <h3 style="margin-bottom: 20px;">Sales Report</h3>
                <p>Sales report functionality will be implemented here.</p>
            </div>
        `;
    }

    static async loadInventoryReport() {
        const reportContainer = document.getElementById('reportContainer');
        
        reportContainer.innerHTML = `
            <div style="background: white; border-radius: 10px; padding: 20px;">
                <h3 style="margin-bottom: 20px;">Inventory Report</h3>
                <p>Inventory report functionality will be implemented here.</p>
            </div>
        `;
    }
}