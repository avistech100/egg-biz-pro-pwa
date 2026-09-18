class InventoryModule {
    static async loadInventoryModule() {
        const mainContent = document.getElementById('mainContent');
        
        mainContent.innerHTML = `
            <h2 class="page-title">Inventory Management</h2>
            
            <div style="display: flex; gap: 15px; margin-bottom: 20px; flex-wrap: wrap;">
                <button class="btn btn-primary" onclick="InventoryModule.showAddStockModal()">
                    <i class="fas fa-plus"></i> Add Stock
                </button>
                <button class="btn" onclick="InventoryModule.exportInventory()">
                    <i class="fas fa-file-export"></i> Export
                </button>
            </div>
            
            <div class="stats-cards" id="inventoryStats">
                <!-- Inventory stats will be loaded here -->
            </div>
            
            <div style="margin-top: 30px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                    <h3>Current Inventory</h3>
                </div>
                <div id="inventorySummary"></div>
            </div>
            
            <div style="margin-top: 30px;">
                <h3>Stock Layers (FIFO)</h3>
                <div id="stockLayersTable"></div>
            </div>
        `;
        
        await this.loadInventoryStats();
        await this.loadInventorySummary();
        await this.loadStockLayers();
    }

    static async loadInventoryStats() {
        const inventoryStats = document.getElementById('inventoryStats');
        
        try {
            // 获取库存汇总
            const inventoryDoc = await db.collection('inventory').doc('main_standard').get();
            const inventory = inventoryDoc.exists ? inventoryDoc.data() : { 
                total_pieces: 0, 
                total_crates: 0,
                valuation: 0
            };
            
            // 获取定价设置
            const settingsDoc = await db.collection('settings').doc('pricing').get();
            const settings = settingsDoc.exists ? settingsDoc.data() : {
                pieces_per_crate: 30,
                selling_price_per_crate: 3000,
                selling_price_per_piece: 100,
                cost_per_crate: 2500
            };
            
            // 计算理论价值
            const theoreticalValue = (inventory.total_pieces || 0) * (settings.selling_price_per_piece || 100);
            
            inventoryStats.innerHTML = `
                <div class="stat-card" style="border-top-color: #2196F3">
                    <h3>Total Crates</h3>
                    <div class="value">${inventory.total_crates || 0}</div>
                    <i class="fas fa-box" style="color: #2196F3; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #4CAF50">
                    <h3>Total Pieces</h3>
                    <div class="value">${inventory.total_pieces || 0}</div>
                    <i class="fas fa-egg" style="color: #4CAF50; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #FF9800">
                    <h3>Current Value</h3>
                    <div class="value">${authManager.formatCurrency(inventory.valuation || 0)}</div>
                    <i class="fas fa-rupee-sign" style="color: #FF9800; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #9C27B0">
                    <h3>Theoretical Value</h3>
                    <div class="value">${authManager.formatCurrency(theoreticalValue)}</div>
                    <i class="fas fa-chart-line" style="color: #9C27B0; margin-top: 10px; font-size: 24px;"></i>
                </div>
            `;
            
        } catch (error) {
            console.error('Error loading inventory stats:', error);
        }
    }

    static async loadInventorySummary() {
        const inventorySummary = document.getElementById('inventorySummary');
        
        try {
            const inventoryDoc = await db.collection('inventory').doc('main_standard').get();
            const inventory = inventoryDoc.exists ? inventoryDoc.data() : { 
                total_pieces: 0, 
                total_crates: 0,
                valuation: 0,
                last_updated: null
            };
            
            const lastUpdated = inventory.last_updated ? 
                new Date(inventory.last_updated.toDate()).toLocaleString() : 'Never';
            
            // 获取定价设置
            const settingsDoc = await db.collection('settings').doc('pricing').get();
            const settings = settingsDoc.exists ? settingsDoc.data() : {
                pieces_per_crate: 30,
                selling_price_per_crate: 3000,
                selling_price_per_piece: 100,
                cost_per_crate: 2500
            };
            
            // 计算平均成本
            const avgCostPerPiece = inventory.total_pieces > 0 ? 
                (inventory.valuation || 0) / inventory.total_pieces : 
                settings.cost_per_crate / settings.pieces_per_crate;
            
            const avgCostPerCrate = avgCostPerPiece * settings.pieces_per_crate;
            
            inventorySummary.innerHTML = `
                <div style="background: white; border-radius: 10px; padding: 20px; box-shadow: 0 3px 10px rgba(0,0,0,0.08);">
                    <h4 style="margin-bottom: 15px; color: #333;">Inventory Summary</h4>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 20px;">
                        <div>
                            <p style="color: #666; font-size: 14px; margin-bottom: 5px;">Total Crates</p>
                            <p style="font-size: 24px; font-weight: bold; color: #2196F3;">
                                ${inventory.total_crates || 0}
                            </p>
                        </div>
                        <div>
                            <p style="color: #666; font-size: 14px; margin-bottom: 5px;">Total Pieces</p>
                            <p style="font-size: 24px; font-weight: bold; color: #4CAF50;">
                                ${inventory.total_pieces || 0}
                            </p>
                        </div>
                        <div>
                            <p style="color: #666; font-size: 14px; margin-bottom: 5px;">Valuation (Cost)</p>
                            <p style="font-size: 24px; font-weight: bold; color: #FF9800;">
                                ${authManager.formatCurrency(inventory.valuation || 0)}
                            </p>
                        </div>
                        <div>
                            <p style="color: #666; font-size: 14px; margin-bottom: 5px;">Avg Cost per Crate</p>
                            <p style="font-size: 24px; font-weight: bold; color: #9C27B0;">
                                ${authManager.formatCurrency(avgCostPerCrate)}
                            </p>
                        </div>
                    </div>
                    <div style="margin-top: 15px; padding-top: 15px; border-top: 1px solid #eee;">
                        <p style="color: #888; font-size: 12px;">
                            <i class="fas fa-clock"></i> Last Updated: ${lastUpdated}
                        </p>
                    </div>
                </div>
            `;
            
        } catch (error) {
            console.error('Error loading inventory summary:', error);
            inventorySummary.innerHTML = '<p>Error loading inventory summary</p>';
        }
    }

    static async loadStockLayers() {
        const stockLayersTable = document.getElementById('stockLayersTable');
        
        try {
            const snapshot = await db.collection('stock_layers')
                .where('branch', '==', 'main')
                .where('status', '==', 'active')
                .orderBy('timestamp', 'asc')
                .get();
            
            if (snapshot.empty) {
                stockLayersTable.innerHTML = '<p>No stock layers found</p>';
                return;
            }
            
            let tableHTML = `
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Added Date</th>
                            <th>Pieces Added</th>
                            <th>Pieces Remaining</th>
                            <th>Cost per Crate</th>
                            <th>Cost per Piece</th>
                            <th>Total Value</th>
                            <th>Added By</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            
            let totalAdded = 0;
            let totalRemaining = 0;
            let totalValue = 0;
            
            snapshot.forEach(doc => {
                const layer = doc.data();
                const date = layer.timestamp ? 
                    new Date(layer.timestamp.toDate()).toLocaleDateString() : 'N/A';
                
                const layerValue = (layer.pieces_remaining || 0) * (layer.cost_per_piece || 0);
                
                totalAdded += layer.pieces_added || 0;
                totalRemaining += layer.pieces_remaining || 0;
                totalValue += layerValue;
                
                tableHTML += `
                    <tr>
                        <td>${date}</td>
                        <td>${layer.pieces_added}</td>
                        <td>${layer.pieces_remaining}</td>
                        <td>${authManager.formatCurrency(layer.cost_per_crate || 0)}</td>
                        <td>${authManager.formatCurrency(layer.cost_per_piece || 0)}</td>
                        <td>${authManager.formatCurrency(layerValue)}</td>
                        <td>${layer.added_by_name || '-'}</td>
                        <td>
                            ${authManager.userRole === 'admin' ? `
                                <button class="btn" onclick="InventoryModule.deleteStockLayer('${doc.id}')" 
                                        style="padding: 2px 8px; color: #F44336;">
                                    <i class="fas fa-trash"></i>
                                </button>
                            ` : '-'}
                        </td>
                    </tr>
                `;
            });
            
            tableHTML += `
                    </tbody>
                    <tfoot>
                        <tr style="background-color: #f9f9f9; font-weight: bold;">
                            <td>TOTAL</td>
                            <td>${totalAdded}</td>
                            <td>${totalRemaining}</td>
                            <td colspan="2"></td>
                            <td>${authManager.formatCurrency(totalValue)}</td>
                            <td colspan="2"></td>
                        </tr>
                    </tfoot>
                </table>
            `;
            
            stockLayersTable.innerHTML = tableHTML;
            
        } catch (error) {
            console.error('Error loading stock layers:', error);
            stockLayersTable.innerHTML = '<p>Error loading stock layers</p>';
        }
    }

    static showAddStockModal() {
        const modal = document.getElementById('actionModal');
        const modalBody = document.getElementById('modalBody');
        const modalTitle = document.getElementById('modalTitle');
        
        modalTitle.textContent = 'Add Stock';
        
        // 获取当前定价设置
        const pricing = authManager.getPricingSettings();
        const defaultCostPerCrate = pricing.cost_per_crate || 2500;
        
        modalBody.innerHTML = `
            <div class="form-group">
                <label>Stock Type</label>
                <select id="stockType" class="form-control" disabled>
                    <option value="standard" selected>Standard Grade A</option>
                </select>
                <small>Only standard eggs are supported in this version</small>
            </div>
            
            <div class="form-group">
                <label>Add by</label>
                <select id="addBy" class="form-control" onchange="InventoryModule.toggleStockInputs()">
                    <option value="crates">Crates</option>
                    <option value="pieces">Pieces</option>
                </select>
            </div>
            
            <div id="cratesInput" class="form-group">
                <label>Number of Crates</label>
                <input type="number" id="crates" class="form-control" min="1" value="1">
            </div>
            
            <div id="piecesInput" class="form-group" style="display: none;">
                <label>Number of Pieces</label>
                <input type="number" id="pieces" class="form-control" min="1" value="30">
                <small>${pricing.pieces_per_crate || 30} pieces = 1 crate</small>
            </div>
            
            <div class="form-group">
                <label>Cost per Crate *</label>
                <input type="number" id="costPerCrate" class="form-control" 
                       value="${defaultCostPerCrate}" min="1" step="0.01" required>
                <small>Purchase cost for this batch</small>
            </div>
            
            <div class="form-group">
                <label>Cost per Piece</label>
                <input type="text" id="costPerPiece" class="form-control" readonly>
            </div>
            
            <div class="form-group">
                <label>Total Cost</label>
                <input type="text" id="totalCost" class="form-control" readonly>
            </div>
            
            <div class="form-group">
                <label>Reference/Invoice Number (Optional)</label>
                <input type="text" id="reference" class="form-control" placeholder="Enter reference number">
            </div>
            
            <div class="form-group">
                <label>Notes (Optional)</label>
                <textarea id="notes" class="form-control" rows="3" placeholder="Enter notes"></textarea>
            </div>
        `;
        
        // 计算成本
        const calculateCosts = () => {
            const costPerCrate = parseFloat(document.getElementById('costPerCrate').value) || 0;
            const piecesPerCrate = pricing.pieces_per_crate || 30;
            const costPerPiece = costPerCrate / piecesPerCrate;
            
            document.getElementById('costPerPiece').value = 
                authManager.formatCurrency(costPerPiece);
            
            // 计算总成本
            const addBy = document.getElementById('addBy').value;
            let totalPieces = 0;
            
            if (addBy === 'crates') {
                const crates = parseInt(document.getElementById('crates').value) || 0;
                totalPieces = crates * piecesPerCrate;
            } else {
                totalPieces = parseInt(document.getElementById('pieces').value) || 0;
            }
            
            const totalCost = totalPieces * costPerPiece;
            document.getElementById('totalCost').value = 
                authManager.formatCurrency(totalCost);
        };
        
        // 绑定事件
        document.getElementById('costPerCrate').addEventListener('input', calculateCosts);
        document.getElementById('crates').addEventListener('input', calculateCosts);
        document.getElementById('pieces').addEventListener('input', calculateCosts);
        
        // 初始计算
        calculateCosts();
        
        modal.classList.add('active');
        
        document.getElementById('confirmBtn').onclick = async () => {
            await this.addStock();
        };
    }

    static toggleStockInputs() {
        const addBy = document.getElementById('addBy').value;
        document.getElementById('cratesInput').style.display = 
            addBy === 'crates' ? 'block' : 'none';
        document.getElementById('piecesInput').style.display = 
            addBy === 'pieces' ? 'block' : 'none';
        
        // 重新计算
        this.calculateCosts();
    }

    static calculateCosts() {
        const pricing = authManager.getPricingSettings();
        const costPerCrate = parseFloat(document.getElementById('costPerCrate').value) || 0;
        const piecesPerCrate = pricing.pieces_per_crate || 30;
        const costPerPiece = costPerCrate / piecesPerCrate;
        
        document.getElementById('costPerPiece').value = 
            authManager.formatCurrency(costPerPiece);
        
        const addBy = document.getElementById('addBy').value;
        let totalPieces = 0;
        
        if (addBy === 'crates') {
            const crates = parseInt(document.getElementById('crates').value) || 0;
            totalPieces = crates * piecesPerCrate;
        } else {
            totalPieces = parseInt(document.getElementById('pieces').value) || 0;
        }
        
        const totalCost = totalPieces * costPerPiece;
        document.getElementById('totalCost').value = 
            authManager.formatCurrency(totalCost);
    }

    static async addStock() {
        const addBy = document.getElementById('addBy').value;
        const costPerCrate = parseFloat(document.getElementById('costPerCrate').value) || 0;
        const reference = document.getElementById('reference').value.trim();
        const notes = document.getElementById('notes').value.trim();
        
        const pricing = authManager.getPricingSettings();
        const piecesPerCrate = pricing.pieces_per_crate || 30;
        const costPerPiece = costPerCrate / piecesPerCrate;
        
        let piecesAdded = 0;
        let cratesAdded = 0;
        
        if (addBy === 'crates') {
            cratesAdded = parseInt(document.getElementById('crates').value) || 0;
            piecesAdded = cratesAdded * piecesPerCrate;
        } else {
            piecesAdded = parseInt(document.getElementById('pieces').value) || 0;
            cratesAdded = Math.floor(piecesAdded / piecesPerCrate);
        }
        
        if (piecesAdded <= 0) {
            toastr.error('Please enter a valid quantity');
            return;
        }
        
        if (costPerCrate <= 0) {
            toastr.error('Please enter a valid cost');
            return;
        }
        
        const totalCost = piecesAdded * costPerPiece;
        
        const stockData = {
            layer_id: `layer_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`,
            egg_type: 'standard',
            pieces_added: piecesAdded,
            crates_added: cratesAdded,
            cost_per_crate: costPerCrate,
            cost_per_piece: costPerPiece,
            total_cost: totalCost,
            added_by: authManager.currentUser.uid,
            added_by_name: authManager.userData.name,
            added_by_role: authManager.userRole,
            reference: reference || null,
            notes: notes || null,
            timestamp: firebase.firestore.FieldValue.serverTimestamp(),
            pieces_remaining: piecesAdded,
            branch: 'main',
            status: 'active'
        };
        
        try {
            // 如果离线，添加到队列
            if (!navigator.onLine) {
                offlineSyncManager.addToQueue('stock_add', stockData, 'create');
                toastr.success('Stock addition queued for offline sync. Will sync when online.');
                document.getElementById('actionModal').classList.remove('active');
                return;
            }
            
            // 在线处理
            await this.processStockAddOnline(stockData);
            
        } catch (error) {
            console.error('Error adding stock:', error);
            toastr.error('Failed to add stock');
        }
    }

    static async processStockAddOnline(stockData) {
        try {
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
                action: 'stock_added',
                details: {
                    pieces: stockData.pieces_added,
                    cost: stockData.total_cost,
                    cost_per_crate: stockData.cost_per_crate,
                    reference: stockData.reference
                },
                user_id: authManager.currentUser.uid,
                user_name: authManager.userData.name,
                user_role: authManager.userRole,
                branch: 'main',
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                reference: stockData.layer_id
            });
            
            toastr.success('Stock added successfully!');
            document.getElementById('actionModal').classList.remove('active');
            
            // 刷新库存显示
            this.loadInventoryStats();
            this.loadInventorySummary();
            this.loadStockLayers();
            
        } catch (error) {
            console.error('Error saving stock:', error);
            toastr.error('Failed to add stock');
        }
    }

    static async deleteStockLayer(layerId) {
        if (confirm('Delete this stock layer? This will remove it from inventory valuation.')) {
            try {
                // 获取层数据
                const layerDoc = await db.collection('stock_layers').doc(layerId).get();
                if (!layerDoc.exists) {
                    toastr.error('Stock layer not found');
                    return;
                }
                
                const layer = layerDoc.data();
                
                // 软删除：标记为已删除
                await db.collection('stock_layers').doc(layerId).update({
                    status: 'deleted',
                    deleted_by: authManager.currentUser.uid,
                    deleted_at: firebase.firestore.FieldValue.serverTimestamp(),
                    deleted_reason: 'Manual deletion by admin'
                });
                
                // 更新库存汇总
                const remainingValue = (layer.pieces_remaining || 0) * (layer.cost_per_piece || 0);
                await db.collection('inventory').doc('main_standard').update({
                    total_pieces: firebase.firestore.FieldValue.increment(-(layer.pieces_remaining || 0)),
                    total_crates: firebase.firestore.FieldValue.increment(-Math.floor((layer.pieces_remaining || 0) / (authManager.pricingSettings.pieces_per_crate || 30))),
                    valuation: firebase.firestore.FieldValue.increment(-remainingValue),
                    last_updated: firebase.firestore.FieldValue.serverTimestamp()
                });
                
                toastr.success('Stock layer deleted');
                
                // 记录活动
                await db.collection('activities').add({
                    action: 'stock_layer_deleted',
                    details: {
                        layer_id: layerId,
                        pieces_removed: layer.pieces_remaining,
                        value_removed: remainingValue
                    },
                    user_id: authManager.currentUser.uid,
                    user_name: authManager.userData.name,
                    user_role: authManager.userRole,
                    branch: 'main',
                    timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                    reference: layerId
                });
                
                // 刷新显示
                this.loadInventoryStats();
                this.loadInventorySummary();
                this.loadStockLayers();
                
            } catch (error) {
                console.error('Error deleting stock layer:', error);
                toastr.error('Failed to delete stock layer');
            }
        }
    }

    static async exportInventory() {
        try {
            // 获取库存汇总
            const inventoryDoc = await db.collection('inventory').doc('main_standard').get();
            const inventory = inventoryDoc.exists ? inventoryDoc.data() : { 
                total_pieces: 0, 
                total_crates: 0,
                valuation: 0
            };
            
            // 获取库存层
            const layersSnapshot = await db.collection('stock_layers')
                .where('branch', '==', 'main')
                .where('status', '==', 'active')
                .get();
            
            let csv = 'Inventory Report\n';
            csv += `Generated: ${new Date().toLocaleString()}\n\n`;
            csv += 'SUMMARY\n';
            csv += 'Metric,Value\n';
            csv += `Total Crates,${inventory.total_crates || 0}\n`;
            csv += `Total Pieces,${inventory.total_pieces || 0}\n`;
            csv += `Total Valuation,${inventory.valuation || 0}\n\n`;
            
            csv += 'STOCK LAYERS (FIFO)\n';
            csv += 'Layer ID,Added Date,Pieces Added,Pieces Remaining,Cost per Crate,Cost per Piece,Total Value,Added By\n';
            
            layersSnapshot.forEach(doc => {
                const layer = doc.data();
                const date = layer.timestamp ? 
                    new Date(layer.timestamp.toDate()).toLocaleDateString() : 'N/A';
                const layerValue = (layer.pieces_remaining || 0) * (layer.cost_per_piece || 0);
                
                csv += `"${layer.layer_id}","${date}",${layer.pieces_added},${layer.pieces_remaining},`;
                csv += `${layer.cost_per_crate},${layer.cost_per_piece},${layerValue},"${layer.added_by_name}"\n`;
            });
            
            // 创建下载链接
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `inventory_report_${new Date().toISOString().split('T')[0]}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            
            toastr.success('Inventory exported successfully!');
            
        } catch (error) {
            console.error('Error exporting inventory:', error);
            toastr.error('Failed to export inventory');
        }
    }
}