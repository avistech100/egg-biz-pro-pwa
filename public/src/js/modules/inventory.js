class InventoryModule {
    static async loadInventoryModule() {
        const mainContent = document.getElementById('mainContent');
        
        mainContent.innerHTML = `
            <h2 class="page-title">Inventory Management</h2>
            
            <div style="display: flex; gap: 15px; margin-bottom: 20px;">
                <button class="btn btn-primary" onclick="InventoryModule.showAddStockModal()">
                    <i class="fas fa-plus"></i> Add Stock
                </button>
                <button class="btn" onclick="InventoryModule.showSpoilageModal()">
                    <i class="fas fa-times-circle"></i> Record Spoilage
                </button>
                <button class="btn" onclick="InventoryModule.showTransferModal()">
                    <i class="fas fa-exchange-alt"></i> Transfer Stock
                </button>
            </div>
            
            <div class="stats-cards" id="inventoryStats">
                <!-- Inventory stats will be loaded here -->
            </div>
            
            <div style="margin-top: 30px;">
                <h3>Current Inventory</h3>
                <div id="inventoryTable"></div>
            </div>
        `;
        
        await this.loadInventoryStats();
        await this.loadInventoryTable();
    }

    static async loadInventoryStats() {
        const inventoryStats = document.getElementById('inventoryStats');
        
        try {
            const snapshot = await db.collection('inventory')
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            let totalCrates = 0;
            let totalValue = 0;
            
            snapshot.forEach(doc => {
                const data = doc.data();
                totalCrates += data.crates || 0;
                totalValue += (data.crates || 0) * (data.pricePerCrate || 300);
            });
            
            inventoryStats.innerHTML = `
                <div class="stat-card" style="border-top-color: #2196F3">
                    <h3>Total Crates</h3>
                    <div class="value">${totalCrates}</div>
                    <i class="fas fa-box" style="color: #2196F3; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #4CAF50">
                    <h3>Inventory Value</h3>
                    <div class="value">₹${totalValue}</div>
                    <i class="fas fa-rupee-sign" style="color: #4CAF50; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #FF9800">
                    <h3>Egg Types</h3>
                    <div class="value">${snapshot.size}</div>
                    <i class="fas fa-egg" style="color: #FF9800; margin-top: 10px; font-size: 24px;"></i>
                </div>
            `;
            
        } catch (error) {
            console.error('Error loading inventory stats:', error);
        }
    }

    static async loadInventoryTable() {
        const inventoryTable = document.getElementById('inventoryTable');
        
        try {
            const snapshot = await db.collection('inventory')
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            if (snapshot.empty) {
                inventoryTable.innerHTML = '<p>No inventory found. Add some stock to get started.</p>';
                return;
            }
            
            let tableHTML = `
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Egg Type</th>
                            <th>Crates</th>
                            <th>Pieces</th>
                            <th>Price/Crate</th>
                            <th>Total Value</th>
                            <th>Last Updated</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            
            snapshot.forEach(doc => {
                const data = doc.data();
                const totalValue = (data.crates || 0) * (data.pricePerCrate || 300);
                const lastUpdated = data.lastUpdated ? 
                    new Date(data.lastUpdated.toDate()).toLocaleDateString() : 'N/A';
                
                tableHTML += `
                    <tr>
                        <td>${data.eggType || 'Standard'}</td>
                        <td>${data.crates || 0}</td>
                        <td>${data.pieces || 0}</td>
                        <td>₹${data.pricePerCrate || 300}</td>
                        <td>₹${totalValue}</td>
                        <td>${lastUpdated}</td>
                        <td>
                            <button class="btn" onclick="InventoryModule.editStock('${doc.id}')" style="padding: 5px 10px;">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn" onclick="InventoryModule.adjustPrice('${doc.id}')" style="padding: 5px 10px;">
                                <i class="fas fa-tag"></i>
                            </button>
                        </td>
                    </tr>
                `;
            });
            
            tableHTML += '</tbody></table>';
            inventoryTable.innerHTML = tableHTML;
            
        } catch (error) {
            console.error('Error loading inventory table:', error);
        }
    }

    static showAddStockModal() {
        const modal = document.getElementById('actionModal');
        const modalBody = document.getElementById('modalBody');
        const modalTitle = document.getElementById('modalTitle');
        
        modalTitle.textContent = 'Add New Stock';
        modalBody.innerHTML = `
            <div class="form-group">
                <label>Egg Type</label>
                <select id="eggType" class="form-control">
                    <option value="standard">Standard Grade A</option>
                    <option value="premium">Premium Grade AA</option>
                    <option value="organic">Organic Free-range</option>
                    <option value="quail">Quail Eggs</option>
                </select>
            </div>
            <div class="form-group">
                <label>Crates</label>
                <input type="number" id="crates" class="form-control" min="1" value="1">
            </div>
            <div class="form-group">
                <label>Pieces (optional)</label>
                <input type="number" id="pieces" class="form-control" min="0" value="0">
                <small>Enter pieces if not a full crate</small>
            </div>
            <div class="form-group">
                <label>Price per Crate</label>
                <input type="number" id="pricePerCrate" class="form-control" min="1" value="300">
            </div>
            <div class="form-group">
                <label>Supplier (optional)</label>
                <select id="supplier" class="form-control">
                    <option value="">Select Supplier</option>
                </select>
            </div>
            <div class="form-group">
                <label>Purchase Cost</label>
                <input type="number" id="purchaseCost" class="form-control" min="1">
            </div>
        `;
        
        modal.classList.add('active');
        
        document.getElementById('confirmBtn').onclick = async () => {
            await this.addStock();
            modal.classList.remove('active');
        };
    }

    static async addStock() {
        const stockData = {
            eggType: document.getElementById('eggType').value,
            crates: parseInt(document.getElementById('crates').value),
            pieces: parseInt(document.getElementById('pieces').value) || 0,
            pricePerCrate: parseFloat(document.getElementById('pricePerCrate').value),
            supplier: document.getElementById('supplier').value,
            purchaseCost: parseFloat(document.getElementById('purchaseCost').value),
            branch: authManager.userData.branch || 'main',
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        try {
            // Update or create inventory
            await dbManager.updateStock(
                stockData.eggType,
                stockData.crates,
                stockData.pieces
            );
            
            // Record purchase
            if (stockData.supplier) {
                await db.collection('purchases').add({
                    ...stockData,
                    type: 'stock_in',
                    userId: authManager.currentUser.uid,
                    userName: authManager.userData.name
                });
            }
            
            // Log activity
            await db.collection('activities').add({
                userId: authManager.currentUser.uid,
                action: 'stock_added',
                details: stockData,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            toastr.success('Stock added successfully!');
            this.loadInventoryStats();
            this.loadInventoryTable();
            
        } catch (error) {
            console.error('Error adding stock:', error);
            toastr.error('Failed to add stock');
        }
    }
}