class InventoryModule {
    static async loadInventoryModule() {
        const mainContent = document.getElementById('mainContent');
        
        mainContent.innerHTML = `
            <h2 class="page-title">Inventory Management</h2>
            
            <div style="display: flex; gap: 15px; margin-bottom: 20px; flex-wrap: wrap;">
                <button class="btn btn-primary" onclick="InventoryModule.showAddStockModal()">
                    <i class="fas fa-plus"></i> Add Stock
                </button>
                <button class="btn" onclick="InventoryModule.showStockPurchaseModal()">
                    <i class="fas fa-shopping-cart"></i> Purchase Stock
                </button>
                <button class="btn" onclick="InventoryModule.showSpoilageModal()">
                    <i class="fas fa-times-circle"></i> Record Spoilage
                </button>
                <button class="btn" onclick="InventoryModule.showTransferModal()">
                    <i class="fas fa-exchange-alt"></i> Transfer Stock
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
                    <div>
                        <input type="text" id="searchInventory" class="form-control" 
                               placeholder="Search inventory..." style="width: 200px; display: inline-block;">
                    </div>
                </div>
                <div id="inventoryTable"></div>
            </div>
        `;
        
        await this.loadInventoryStats();
        await this.loadInventoryTable();
        this.initInventorySearch();
    }

    static async loadInventoryStats() {
        const inventoryStats = document.getElementById('inventoryStats');
        
        try {
            const snapshot = await db.collection('inventory')
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            let totalCrates = 0;
            let totalValue = 0;
            let lowStockItems = 0;
            
            snapshot.forEach(doc => {
                const data = doc.data();
                totalCrates += data.crates || 0;
                totalValue += (data.crates || 0) * (data.pricePerCrate || 300);
                
                // Check for low stock (less than 10 crates)
                if ((data.crates || 0) < 10) {
                    lowStockItems++;
                }
            });
            
            inventoryStats.innerHTML = `
                <div class="stat-card" style="border-top-color: #2196F3">
                    <h3>Total Crates</h3>
                    <div class="value">${totalCrates}</div>
                    <i class="fas fa-box" style="color: #2196F3; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #4CAF50">
                    <h3>Inventory Value</h3>
                    <div class="value">₹${totalValue.toLocaleString()}</div>
                    <i class="fas fa-rupee-sign" style="color: #4CAF50; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #FF9800">
                    <h3>Egg Types</h3>
                    <div class="value">${snapshot.size}</div>
                    <i class="fas fa-egg" style="color: #FF9800; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: ${lowStockItems > 0 ? '#F44336' : '#9C27B0'}">
                    <h3>Low Stock Items</h3>
                    <div class="value">${lowStockItems}</div>
                    <i class="fas fa-exclamation-triangle" style="color: ${lowStockItems > 0 ? '#F44336' : '#9C27B0'}; margin-top: 10px; font-size: 24px;"></i>
                </div>
            `;
            
        } catch (error) {
            console.error('Error loading inventory stats:', error);
        }
    }

    static async loadInventoryTable(searchTerm = '') {
        const inventoryTable = document.getElementById('inventoryTable');
        
        try {
            const snapshot = await db.collection('inventory')
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            if (snapshot.empty) {
                inventoryTable.innerHTML = '<p>No inventory found. Add some stock to get started.</p>';
                return;
            }
            
            let inventoryItems = [];
            snapshot.forEach(doc => {
                const data = doc.data();
                // Filter by search term
                if (!searchTerm || 
                    data.eggType.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    data.eggName.toLowerCase().includes(searchTerm.toLowerCase())) {
                    inventoryItems.push({ id: doc.id, ...data });
                }
            });
            
            if (inventoryItems.length === 0) {
                inventoryTable.innerHTML = '<p>No matching inventory found.</p>';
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
                            <th>Status</th>
                            <th>Last Updated</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            
            inventoryItems.forEach(data => {
                const totalValue = (data.crates || 0) * (data.pricePerCrate || 300);
                const lastUpdated = data.lastUpdated ? 
                    new Date(data.lastUpdated.toDate()).toLocaleDateString() : 'N/A';
                
                // Determine stock status
                let status = 'Good';
                let statusColor = '#4CAF50';
                if ((data.crates || 0) < 5) {
                    status = 'Very Low';
                    statusColor = '#F44336';
                } else if ((data.crates || 0) < 10) {
                    status = 'Low';
                    statusColor = '#FF9800';
                }
                
                tableHTML += `
                    <tr>
                        <td>
                            <strong>${data.eggName || data.eggType}</strong>
                            <br><small>${data.eggType}</small>
                        </td>
                        <td>${data.crates || 0}</td>
                        <td>${data.pieces || 0}</td>
                        <td>₹${data.pricePerCrate || 300}</td>
                        <td><strong>₹${totalValue.toLocaleString()}</strong></td>
                        <td>
                            <span style="padding: 4px 8px; border-radius: 12px; font-size: 12px;
                                  background-color: ${statusColor}20; color: ${statusColor};">
                                ${status}
                            </span>
                        </td>
                        <td>${lastUpdated}</td>
                        <td>
                            <button class="btn" onclick="InventoryModule.adjustStock('${data.id}')" 
                                    style="padding: 5px 10px;" title="Adjust Stock">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn" onclick="InventoryModule.adjustPrice('${data.id}')" 
                                    style="padding: 5px 10px; color: #FF9800;" title="Adjust Price">
                                <i class="fas fa-tag"></i>
                            </button>
                            ${(authManager.userRole === 'admin' || authManager.userRole === 'manager') ? `
                                <button class="btn" onclick="InventoryModule.deleteStock('${data.id}')" 
                                        style="padding: 5px 10px; color: #F44336;" title="Delete">
                                    <i class="fas fa-trash"></i>
                                </button>
                            ` : ''}
                        </td>
                    </tr>
                `;
            });
            
            tableHTML += '</tbody></table>';
            inventoryTable.innerHTML = tableHTML;
            
        } catch (error) {
            console.error('Error loading inventory table:', error);
            inventoryTable.innerHTML = '<p>Error loading inventory. Please try again.</p>';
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
                    <option value="other">Other</option>
                </select>
            </div>
            
            <div id="customEggType" class="form-group" style="display: none;">
                <label>Custom Egg Type Name</label>
                <input type="text" id="customEggName" class="form-control" placeholder="Enter egg type name">
            </div>
            
            <div class="form-group">
                <label>Crates</label>
                <input type="number" id="crates" class="form-control" min="0" value="0">
            </div>
            
            <div class="form-group">
                <label>Pieces</label>
                <input type="number" id="pieces" class="form-control" min="0" value="0">
                <small>Enter pieces if not a full crate (30 pieces = 1 crate)</small>
            </div>
            
            <div class="form-group">
                <label>Price per Crate</label>
                <input type="number" id="pricePerCrate" class="form-control" min="1" value="300">
            </div>
            
            <div class="form-group">
                <label>Source</label>
                <select id="stockSource" class="form-control">
                    <option value="adjustment">Stock Adjustment</option>
                    <option value="transfer">Transfer from Other Branch</option>
                    <option value="return">Customer Return</option>
                    <option value="other">Other</option>
                </select>
            </div>
            
            <div class="form-group">
                <label>Notes</label>
                <textarea id="stockNotes" class="form-control" rows="3" placeholder="Enter notes"></textarea>
            </div>
        `;
        
        // Show/hide custom egg type field
        document.getElementById('eggType').addEventListener('change', function() {
            document.getElementById('customEggType').style.display = 
                this.value === 'other' ? 'block' : 'none';
        });
        
        modal.classList.add('active');
        
        document.getElementById('confirmBtn').onclick = async () => {
            await this.addStock();
            modal.classList.remove('active');
        };
    }

    static showStockPurchaseModal() {
        const modal = document.getElementById('actionModal');
        const modalBody = document.getElementById('modalBody');
        const modalTitle = document.getElementById('modalTitle');
        
        modalTitle.textContent = 'Purchase Stock';
        modalBody.innerHTML = `
            <div class="form-group">
                <label>Supplier</label>
                <select id="purchaseSupplier" class="form-control">
                    <option value="">Select Supplier</option>
                    <option value="new">Add New Supplier</option>
                </select>
            </div>
            
            <div id="newSupplierFields" style="display: none;">
                <div class="form-group">
                    <label>Supplier Name *</label>
                    <input type="text" id="newSupplierName" class="form-control" placeholder="Enter supplier name">
                </div>
                <div class="form-group">
                    <label>Supplier Phone</label>
                    <input type="tel" id="newSupplierPhone" class="form-control" placeholder="Enter phone number">
                </div>
            </div>
            
            <div class="form-group">
                <label>Egg Type</label>
                <select id="purchaseEggType" class="form-control">
                    <option value="standard">Standard Grade A</option>
                    <option value="premium">Premium Grade AA</option>
                    <option value="organic">Organic Free-range</option>
                    <option value="quail">Quail Eggs</option>
                </select>
            </div>
            
            <div class="form-group">
                <label>Quantity (Crates)</label>
                <input type="number" id="purchaseCrates" class="form-control" min="1" value="1">
            </div>
            
            <div class="form-group">
                <label>Purchase Price per Crate</label>
                <input type="number" id="purchasePrice" class="form-control" min="1" value="250">
                <small>Cost price for this purchase</small>
            </div>
            
            <div class="form-group">
                <label>Selling Price per Crate</label>
                <input type="number" id="sellingPrice" class="form-control" min="1" value="300">
                <small>Selling price to customers</small>
            </div>
            
            <div class="form-group">
                <label>Total Purchase Cost</label>
                <input type="number" id="totalCost" class="form-control" readonly>
            </div>
            
            <div class="form-group">
                <label>Payment Method</label>
                <select id="purchasePaymentMethod" class="form-control">
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="credit">Credit</option>
                </select>
            </div>
            
            <div class="form-group">
                <label>Invoice/Reference Number</label>
                <input type="text" id="purchaseReference" class="form-control" placeholder="Enter invoice number">
            </div>
            
            <div class="form-group">
                <label>Notes</label>
                <textarea id="purchaseNotes" class="form-control" rows="2" placeholder="Enter notes"></textarea>
            </div>
        `;
        
        // Calculate total cost
        document.getElementById('purchaseCrates').addEventListener('input', this.calculatePurchaseCost);
        document.getElementById('purchasePrice').addEventListener('input', this.calculatePurchaseCost);
        
        // Show/hide new supplier fields
        document.getElementById('purchaseSupplier').addEventListener('change', function() {
            document.getElementById('newSupplierFields').style.display = 
                this.value === 'new' ? 'block' : 'none';
        });
        
        // Initial calculation
        this.calculatePurchaseCost();
        
        modal.classList.add('active');
        
        document.getElementById('confirmBtn').onclick = async () => {
            await this.processStockPurchase();
            modal.classList.remove('active');
        };
    }

    static calculatePurchaseCost() {
        const crates = parseInt(document.getElementById('purchaseCrates').value) || 0;
        const price = parseFloat(document.getElementById('purchasePrice').value) || 0;
        const totalCost = crates * price;
        document.getElementById('totalCost').value = totalCost.toFixed(2);
    }

    static async addStock() {
        const eggType = document.getElementById('eggType').value;
        const eggName = eggType === 'other' ? 
            document.getElementById('customEggName').value : 
            document.getElementById('eggType').options[document.getElementById('eggType').selectedIndex].text;
        
        const stockData = {
            eggType: eggType,
            eggName: eggName,
            crates: parseInt(document.getElementById('crates').value) || 0,
            pieces: parseInt(document.getElementById('pieces').value) || 0,
            pricePerCrate: parseFloat(document.getElementById('pricePerCrate').value) || 300,
            source: document.getElementById('stockSource').value,
            notes: document.getElementById('stockNotes').value,
            branch: authManager.userData.branch || 'main',
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        try {
            // Check if inventory item exists
            const existingSnapshot = await db.collection('inventory')
                .where('eggType', '==', eggType)
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            if (!existingSnapshot.empty) {
                // Update existing inventory
                const doc = existingSnapshot.docs[0];
                const currentData = doc.data();
                
                await doc.ref.update({
                    crates: (currentData.crates || 0) + stockData.crates,
                    pieces: (currentData.pieces || 0) + stockData.pieces,
                    pricePerCrate: stockData.pricePerCrate,
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                });
            } else {
                // Create new inventory item
                await db.collection('inventory').add({
                    ...stockData,
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
            
            // Record stock movement
            await db.collection('stock_movements').add({
                ...stockData,
                movementType: 'in',
                userId: authManager.currentUser.uid,
                userName: authManager.userData.name
            });
            
            toastr.success('Stock added successfully!');
            this.loadInventoryStats();
            this.loadInventoryTable();
            
        } catch (error) {
            console.error('Error adding stock:', error);
            toastr.error('Failed to add stock');
        }
    }

    static async processStockPurchase() {
        const supplier = document.getElementById('purchaseSupplier').value;
        let supplierName = '';
        let supplierPhone = '';
        
        // Handle new supplier
        if (supplier === 'new') {
            supplierName = document.getElementById('newSupplierName').value;
            supplierPhone = document.getElementById('newSupplierPhone').value;
            
            if (!supplierName) {
                toastr.error('Please enter supplier name');
                return;
            }
            
            // Save new supplier
            const supplierRef = await db.collection('suppliers').add({
                name: supplierName,
                phone: supplierPhone,
                type: 'egg_supplier',
                branch: authManager.userData.branch || 'main',
                createdAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            supplier = supplierRef.id;
        }
        
        const purchaseData = {
            eggType: document.getElementById('purchaseEggType').value,
            crates: parseInt(document.getElementById('purchaseCrates').value) || 0,
            purchasePrice: parseFloat(document.getElementById('purchasePrice').value) || 0,
            sellingPrice: parseFloat(document.getElementById('sellingPrice').value) || 0,
            totalCost: parseFloat(document.getElementById('totalCost').value) || 0,
            paymentMethod: document.getElementById('purchasePaymentMethod').value,
            reference: document.getElementById('purchaseReference').value,
            notes: document.getElementById('purchaseNotes').value,
            supplier: supplier,
            supplierName: supplierName || 'Unknown',
            branch: authManager.userData.branch || 'main',
            timestamp: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        try {
            // Update inventory
            const existingSnapshot = await db.collection('inventory')
                .where('eggType', '==', purchaseData.eggType)
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            if (!existingSnapshot.empty) {
                const doc = existingSnapshot.docs[0];
                const currentData = doc.data();
                
                await doc.ref.update({
                    crates: (currentData.crates || 0) + purchaseData.crates,
                    pricePerCrate: purchaseData.sellingPrice,
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                });
            } else {
                await db.collection('inventory').add({
                    eggType: purchaseData.eggType,
                    eggName: document.getElementById('purchaseEggType').options[document.getElementById('purchaseEggType').selectedIndex].text,
                    crates: purchaseData.crates,
                    pieces: 0,
                    pricePerCrate: purchaseData.sellingPrice,
                    branch: authManager.userData.branch || 'main',
                    lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
            
            // Update cash (deduct purchase cost if paid)
            if (purchaseData.paymentMethod !== 'credit') {
                await CashModule.updateCash({
                    type: 'stock_purchase',
                    amount: purchaseData.totalCost,
                    paymentMethod: purchaseData.paymentMethod,
                    description: `Purchase of ${purchaseData.crates} crates of ${purchaseData.eggType}`,
                    supplier: purchaseData.supplierName,
                    reference: purchaseData.reference
                });
            }
            
            // Record purchase
            await db.collection('purchases').add({
                ...purchaseData,
                type: 'stock_in',
                userId: authManager.currentUser.uid,
                userName: authManager.userData.name
            });
            
            // Record stock movement
            await db.collection('stock_movements').add({
                eggType: purchaseData.eggType,
                eggName: document.getElementById('purchaseEggType').options[document.getElementById('purchaseEggType').selectedIndex].text,
                crates: purchaseData.crates,
                pieces: 0,
                movementType: 'purchase',
                source: 'supplier',
                supplier: purchaseData.supplierName,
                pricePerCrate: purchaseData.purchasePrice,
                totalCost: purchaseData.totalCost,
                branch: authManager.userData.branch || 'main',
                userId: authManager.currentUser.uid,
                userName: authManager.userData.name,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            // Update supplier if credit
            if (purchaseData.paymentMethod === 'credit') {
                await this.updateSupplierCredit(supplier, purchaseData.totalCost);
            }
            
            toastr.success('Stock purchase recorded successfully!');
            this.loadInventoryStats();
            this.loadInventoryTable();
            
        } catch (error) {
            console.error('Error recording stock purchase:', error);
            toastr.error('Failed to record stock purchase');
        }
    }

    static async updateSupplierCredit(supplierId, amount) {
        try {
            const supplierRef = db.collection('suppliers').doc(supplierId);
            const supplierDoc = await supplierRef.get();
            
            if (supplierDoc.exists) {
                const supplier = supplierDoc.data();
                await supplierRef.update({
                    currentCredit: (supplier.currentCredit || 0) + amount,
                    totalPurchases: (supplier.totalPurchases || 0) + amount,
                    lastPurchase: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
        } catch (error) {
            console.error('Error updating supplier credit:', error);
        }
    }

    static async adjustStock(inventoryId) {
        try {
            const inventoryDoc = await db.collection('inventory').doc(inventoryId).get();
            if (!inventoryDoc.exists) {
                toastr.error('Inventory item not found');
                return;
            }
            
            const inventory = inventoryDoc.data();
            const modal = document.getElementById('actionModal');
            const modalBody = document.getElementById('modalBody');
            const modalTitle = document.getElementById('modalTitle');
            
            modalTitle.textContent = 'Adjust Stock';
            modalBody.innerHTML = `
                <div style="margin-bottom: 20px;">
                    <p><strong>Current Stock:</strong> ${inventory.crates || 0} crates, ${inventory.pieces || 0} pieces</p>
                    <p><strong>Egg Type:</strong> ${inventory.eggName || inventory.eggType}</p>
                </div>
                
                <div class="form-group">
                    <label>Adjustment Type</label>
                    <select id="adjustmentType" class="form-control">
                        <option value="add">Add Stock</option>
                        <option value="remove">Remove Stock</option>
                        <option value="set">Set Exact Quantity</option>
                    </select>
                </div>
                
                <div class="form-group">
                    <label>New Crates Quantity</label>
                    <input type="number" id="newCrates" class="form-control" min="0" value="${inventory.crates || 0}">
                </div>
                
                <div class="form-group">
                    <label>New Pieces Quantity</label>
                    <input type="number" id="newPieces" class="form-control" min="0" max="29" value="${inventory.pieces || 0}">
                    <small>Max 29 pieces (30 pieces = 1 crate)</small>
                </div>
                
                <div class="form-group">
                    <label>Reason for Adjustment</label>
                    <select id="adjustmentReason" class="form-control">
                        <option value="correction">Counting Correction</option>
                        <option value="spoilage">Spoilage/Loss</option>
                        <option value="breakage">Breakage</option>
                        <option value="theft">Theft</option>
                        <option value="other">Other</option>
                    </select>
                </div>
                
                <div class="form-group">
                    <label>Notes</label>
                    <textarea id="adjustmentNotes" class="form-control" rows="3" placeholder="Enter adjustment notes"></textarea>
                </div>
            `;
            
            modal.classList.add('active');
            
            document.getElementById('confirmBtn').onclick = async () => {
                await this.processStockAdjustment(inventoryId, inventory);
                modal.classList.remove('active');
            };
            
        } catch (error) {
            console.error('Error adjusting stock:', error);
            toastr.error('Failed to load inventory for adjustment');
        }
    }

    static async processStockAdjustment(inventoryId, oldInventory) {
        const adjustmentType = document.getElementById('adjustmentType').value;
        let newCrates = parseInt(document.getElementById('newCrates').value) || 0;
        let newPieces = parseInt(document.getElementById('newPieces').value) || 0;
        const reason = document.getElementById('adjustmentReason').value;
        const notes = document.getElementById('adjustmentNotes').value;
        
        // Convert pieces to crates if needed
        if (newPieces >= 30) {
            newCrates += Math.floor(newPieces / 30);
            newPieces = newPieces % 30;
        }
        
        let cratesChange = 0;
        let piecesChange = 0;
        
        switch(adjustmentType) {
            case 'add':
                cratesChange = newCrates;
                piecesChange = newPieces;
                break;
            case 'remove':
                cratesChange = -newCrates;
                piecesChange = -newPieces;
                break;
            case 'set':
                cratesChange = newCrates - (oldInventory.crates || 0);
                piecesChange = newPieces - (oldInventory.pieces || 0);
                break;
        }
        
        try {
            // Update inventory
            await db.collection('inventory').doc(inventoryId).update({
                crates: (oldInventory.crates || 0) + cratesChange,
                pieces: (oldInventory.pieces || 0) + piecesChange,
                lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            // Record adjustment
            await db.collection('stock_adjustments').add({
                inventoryId: inventoryId,
                eggType: oldInventory.eggType,
                eggName: oldInventory.eggName || oldInventory.eggType,
                oldCrates: oldInventory.crates || 0,
                oldPieces: oldInventory.pieces || 0,
                newCrates: (oldInventory.crates || 0) + cratesChange,
                newPieces: (oldInventory.pieces || 0) + piecesChange,
                cratesChange: cratesChange,
                piecesChange: piecesChange,
                adjustmentType: adjustmentType,
                reason: reason,
                notes: notes,
                branch: authManager.userData.branch || 'main',
                userId: authManager.currentUser.uid,
                userName: authManager.userData.name,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            toastr.success('Stock adjusted successfully!');
            this.loadInventoryStats();
            this.loadInventoryTable();
            
        } catch (error) {
            console.error('Error adjusting stock:', error);
            toastr.error('Failed to adjust stock');
        }
    }

    static async adjustPrice(inventoryId) {
        try {
            const inventoryDoc = await db.collection('inventory').doc(inventoryId).get();
            if (!inventoryDoc.exists) {
                toastr.error('Inventory item not found');
                return;
            }
            
            const inventory = inventoryDoc.data();
            const modal = document.getElementById('actionModal');
            const modalBody = document.getElementById('modalBody');
            const modalTitle = document.getElementById('modalTitle');
            
            modalTitle.textContent = 'Adjust Price';
            modalBody.innerHTML = `
                <div style="margin-bottom: 20px;">
                    <p><strong>Egg Type:</strong> ${inventory.eggName || inventory.eggType}</p>
                    <p><strong>Current Price:</strong> ₹${inventory.pricePerCrate || 300} per crate</p>
                    <p><strong>Current Stock:</strong> ${inventory.crates || 0} crates</p>
                </div>
                
                <div class="form-group">
                    <label>New Price per Crate *</label>
                    <input type="number" id="newPrice" class="form-control" 
                           value="${inventory.pricePerCrate || 300}" min="1" step="0.01" required>
                </div>
                
                <div class="form-group">
                    <label>Reason for Price Change</label>
                    <select id="priceChangeReason" class="form-control">
                        <option value="market_change">Market Price Change</option>
                        <option value="cost_increase">Cost Increase</option>
                        <option value="promotion">Promotion/Discount</option>
                        <option value="competition">Competition Adjustment</option>
                        <option value="other">Other</option>
                    </select>
                </div>
                
                <div class="form-group">
                    <label>Effective Date</label>
                    <input type="date" id="effectiveDate" class="form-control" 
                           value="${new Date().toISOString().split('T')[0]}">
                </div>
                
                <div class="form-group">
                    <label>Notes</label>
                    <textarea id="priceNotes" class="form-control" rows="3" placeholder="Enter price change notes"></textarea>
                </div>
            `;
            
            modal.classList.add('active');
            
            document.getElementById('confirmBtn').onclick = async () => {
                await this.processPriceAdjustment(inventoryId, inventory);
                modal.classList.remove('active');
            };
            
        } catch (error) {
            console.error('Error adjusting price:', error);
            toastr.error('Failed to load inventory for price adjustment');
        }
    }

    static async processPriceAdjustment(inventoryId, oldInventory) {
        const newPrice = parseFloat(document.getElementById('newPrice').value);
        const reason = document.getElementById('priceChangeReason').value;
        const effectiveDate = document.getElementById('effectiveDate').value;
        const notes = document.getElementById('priceNotes').value;
        
        if (!newPrice || newPrice <= 0) {
            toastr.error('Please enter a valid price');
            return;
        }
        
        try {
            // Update inventory price
            await db.collection('inventory').doc(inventoryId).update({
                pricePerCrate: newPrice,
                lastPriceUpdate: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            // Record price change
            await db.collection('price_changes').add({
                inventoryId: inventoryId,
                eggType: oldInventory.eggType,
                eggName: oldInventory.eggName || oldInventory.eggType,
                oldPrice: oldInventory.pricePerCrate || 300,
                newPrice: newPrice,
                priceChange: newPrice - (oldInventory.pricePerCrate || 300),
                percentageChange: ((newPrice - (oldInventory.pricePerCrate || 300)) / (oldInventory.pricePerCrate || 300)) * 100,
                reason: reason,
                effectiveDate: effectiveDate,
                notes: notes,
                branch: authManager.userData.branch || 'main',
                userId: authManager.currentUser.uid,
                userName: authManager.userData.name,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            toastr.success('Price adjusted successfully!');
            this.loadInventoryStats();
            this.loadInventoryTable();
            
        } catch (error) {
            console.error('Error adjusting price:', error);
            toastr.error('Failed to adjust price');
        }
    }

    static async deleteStock(inventoryId) {
        if (confirm('Are you sure you want to delete this inventory item? This action cannot be undone.')) {
            try {
                await db.collection('inventory').doc(inventoryId).delete();
                toastr.success('Inventory item deleted successfully!');
                this.loadInventoryStats();
                this.loadInventoryTable();
            } catch (error) {
                console.error('Error deleting inventory:', error);
                toastr.error('Failed to delete inventory item');
            }
        }
    }

    static initInventorySearch() {
        let searchTimeout;
        document.getElementById('searchInventory').addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                const searchTerm = e.target.value.trim();
                this.loadInventoryTable(searchTerm);
            }, 500);
        });
    }

    static async exportInventory() {
        try {
            const snapshot = await db.collection('inventory')
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            if (snapshot.empty) {
                toastr.info('No inventory to export');
                return;
            }
            
            let csv = 'Egg Type,Egg Name,Crates,Pieces,Price per Crate,Total Value,Last Updated\n';
            
            snapshot.forEach(doc => {
                const data = doc.data();
                const totalValue = (data.crates || 0) * (data.pricePerCrate || 300);
                const lastUpdated = data.lastUpdated ? 
                    new Date(data.lastUpdated.toDate()).toLocaleDateString() : 'N/A';
                
                csv += `"${data.eggType}","${data.eggName || ''}",${data.crates || 0},${data.pieces || 0},` +
                       `${data.pricePerCrate || 300},${totalValue},"${lastUpdated}"\n`;
            });
            
            // Create download link
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `inventory_${new Date().toISOString().split('T')[0]}.csv`;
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