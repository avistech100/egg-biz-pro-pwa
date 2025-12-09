class CustomersModule {
    static async loadCustomersModule() {
        const mainContent = document.getElementById('mainContent');
        
        mainContent.innerHTML = `
            <h2 class="page-title">Customer Management</h2>
            
            <div style="display: flex; gap: 15px; margin-bottom: 20px; flex-wrap: wrap;">
                <button class="btn btn-primary" onclick="CustomersModule.showAddCustomerModal()">
                    <i class="fas fa-user-plus"></i> Add Customer
                </button>
                <button class="btn" onclick="CustomersModule.importCustomers()">
                    <i class="fas fa-file-import"></i> Import CSV
                </button>
                <button class="btn" onclick="CustomersModule.exportCustomers()">
                    <i class="fas fa-file-export"></i> Export CSV
                </button>
                <div style="flex-grow: 1; max-width: 300px;">
                    <input type="text" id="searchCustomers" class="form-control" 
                           placeholder="Search customers..." onkeyup="CustomersModule.searchCustomers()">
                </div>
            </div>
            
            <div class="stats-cards" id="customerStats">
                <!-- Customer stats will be loaded here -->
            </div>
            
            <div style="margin-top: 30px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                    <h3>Customer List</h3>
                    <div>
                        <label>Show: </label>
                        <select id="customerFilter" class="form-control" style="display: inline-block; width: auto;" 
                                onchange="CustomersModule.filterCustomers()">
                            <option value="all">All Customers</option>
                            <option value="active">Active</option>
                            <option value="inactive">Inactive</option>
                            <option value="debtors">With Debts</option>
                            <option value="regular">Regular (5+ purchases)</option>
                        </select>
                    </div>
                </div>
                
                <div id="customersTableContainer">
                    <div id="customersTable"></div>
                    <div id="customerPagination" style="margin-top: 20px; text-align: center;"></div>
                </div>
            </div>
        `;
        
        await this.loadCustomerStats();
        await this.loadCustomersTable();
        this.initCustomerSearch();
    }

    static async loadCustomerStats() {
        const customerStats = document.getElementById('customerStats');
        
        try {
            const customersSnapshot = await db.collection('customers')
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            const totalCustomers = customersSnapshot.size;
            let activeCustomers = 0;
            let totalDebt = 0;
            let regularCustomers = 0;
            
            customersSnapshot.forEach(doc => {
                const data = doc.data();
                if (data.active !== false) activeCustomers++;
                totalDebt += data.currentDebt || 0;
                if ((data.totalPurchases || 0) >= 5) regularCustomers++;
            });
            
            customerStats.innerHTML = `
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
                    <h3>Total Outstanding</h3>
                    <div class="value">₹${totalDebt.toFixed(2)}</div>
                    <i class="fas fa-money-bill-wave" style="color: #FF9800; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #9C27B0">
                    <h3>Regular Customers</h3>
                    <div class="value">${regularCustomers}</div>
                    <i class="fas fa-star" style="color: #9C27B0; margin-top: 10px; font-size: 24px;"></i>
                </div>
            `;
            
        } catch (error) {
            console.error('Error loading customer stats:', error);
        }
    }

    static async loadCustomersTable(page = 1, filter = 'all', searchTerm = '') {
        const customersTable = document.getElementById('customersTable');
        const pagination = document.getElementById('customerPagination');
        
        const pageSize = 10;
        const startAt = (page - 1) * pageSize;
        
        try {
            let query = db.collection('customers')
                .where('branch', '==', authManager.userData.branch || 'main');
            
            // Apply filters
            if (filter === 'active') {
                query = query.where('active', '==', true);
            } else if (filter === 'inactive') {
                query = query.where('active', '==', false);
            } else if (filter === 'debtors') {
                query = query.where('currentDebt', '>', 0);
            }
            
            // Apply search
            if (searchTerm) {
                // We'll filter client-side for text search due to Firestore limitations
                const snapshot = await query.get();
                let customers = [];
                
                snapshot.forEach(doc => {
                    const data = doc.data();
                    const searchable = `${data.name} ${data.phone} ${data.email} ${data.address}`.toLowerCase();
                    if (searchable.includes(searchTerm.toLowerCase())) {
                        customers.push({ id: doc.id, ...data });
                    }
                });
                
                // Paginate client-side
                const totalPages = Math.ceil(customers.length / pageSize);
                const paginatedCustomers = customers.slice(startAt, startAt + pageSize);
                
                this.renderCustomersTable(paginatedCustomers);
                this.renderCustomerPagination(page, totalPages, filter, searchTerm);
                return;
            }
            
            // Get total count for pagination
            const countSnapshot = await query.get();
            const totalCount = countSnapshot.size;
            const totalPages = Math.ceil(totalCount / pageSize);
            
            // Get paginated data
            let paginatedQuery = query.orderBy('createdAt', 'desc');
            if (startAt > 0) {
                // Need to get document at startAt position for cursor
                const tempSnapshot = await query.orderBy('createdAt', 'desc').limit(startAt).get();
                const lastVisible = tempSnapshot.docs[tempSnapshot.docs.length - 1];
                paginatedQuery = paginatedQuery.startAfter(lastVisible);
            }
            
            const snapshot = await paginatedQuery.limit(pageSize).get();
            const customers = [];
            
            snapshot.forEach(doc => {
                customers.push({ id: doc.id, ...doc.data() });
            });
            
            this.renderCustomersTable(customers);
            this.renderCustomerPagination(page, totalPages, filter, searchTerm);
            
        } catch (error) {
            console.error('Error loading customers:', error);
            customersTable.innerHTML = '<p>Error loading customers. Please try again.</p>';
        }
    }

    static renderCustomersTable(customers) {
        const customersTable = document.getElementById('customersTable');
        
        if (customers.length === 0) {
            customersTable.innerHTML = '<p>No customers found.</p>';
            return;
        }
        
        let tableHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Name</th>
                        <th>Phone</th>
                        <th>Email</th>
                        <th>Total Purchases</th>
                        <th>Current Debt</th>
                        <th>Last Purchase</th>
                        <th>Status</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
        `;
        
        customers.forEach(customer => {
            const lastPurchase = customer.lastPurchase ? 
                new Date(customer.lastPurchase.toDate()).toLocaleDateString() : 'Never';
            
            tableHTML += `
                <tr>
                    <td>${customer.name}</td>
                    <td>${customer.phone || 'N/A'}</td>
                    <td>${customer.email || 'N/A'}</td>
                    <td>${customer.totalPurchases || 0}</td>
                    <td style="color: ${customer.currentDebt > 0 ? '#F44336' : '#4CAF50'}">
                        ₹${(customer.currentDebt || 0).toFixed(2)}
                    </td>
                    <td>${lastPurchase}</td>
                    <td>
                        <span style="padding: 4px 8px; border-radius: 12px; font-size: 12px; 
                              background-color: ${customer.active !== false ? '#E8F5E9' : '#FFEBEE'}; 
                              color: ${customer.active !== false ? '#2E7D32' : '#C62828'}">
                            ${customer.active !== false ? 'Active' : 'Inactive'}
                        </span>
                    </td>
                    <td>
                        <button class="btn" onclick="CustomersModule.viewCustomer('${customer.id}')" 
                                style="padding: 5px 10px;" title="View Details">
                            <i class="fas fa-eye"></i>
                        </button>
                        <button class="btn" onclick="CustomersModule.editCustomer('${customer.id}')" 
                                style="padding: 5px 10px;" title="Edit">
                            <i class="fas fa-edit"></i>
                        </button>
                        <button class="btn" onclick="CustomersModule.toggleCustomerStatus('${customer.id}', ${customer.active !== false})" 
                                style="padding: 5px 10px;" title="${customer.active !== false ? 'Deactivate' : 'Activate'}">
                            <i class="fas ${customer.active !== false ? 'fa-user-slash' : 'fa-user-check'}"></i>
                        </button>
                    </td>
                </tr>
            `;
        });
        
        tableHTML += '</tbody></table>';
        customersTable.innerHTML = tableHTML;
    }

    static renderCustomerPagination(currentPage, totalPages, filter, searchTerm) {
        const pagination = document.getElementById('customerPagination');
        
        if (totalPages <= 1) {
            pagination.innerHTML = '';
            return;
        }
        
        let paginationHTML = `
            <div style="display: inline-block;">
                <button class="btn" onclick="CustomersModule.loadCustomersTable(${currentPage - 1}, '${filter}', '${searchTerm}')" 
                        ${currentPage === 1 ? 'disabled' : ''}>
                    <i class="fas fa-chevron-left"></i>
                </button>
        `;
        
        // Show page numbers
        const maxPages = 5;
        let startPage = Math.max(1, currentPage - Math.floor(maxPages / 2));
        let endPage = Math.min(totalPages, startPage + maxPages - 1);
        
        if (endPage - startPage + 1 < maxPages) {
            startPage = Math.max(1, endPage - maxPages + 1);
        }
        
        for (let i = startPage; i <= endPage; i++) {
            paginationHTML += `
                <button class="btn ${i === currentPage ? 'btn-primary' : ''}" 
                        onclick="CustomersModule.loadCustomersTable(${i}, '${filter}', '${searchTerm}')"
                        style="margin: 0 2px; min-width: 40px;">
                    ${i}
                </button>
            `;
        }
        
        paginationHTML += `
                <button class="btn" onclick="CustomersModule.loadCustomersTable(${currentPage + 1}, '${filter}', '${searchTerm}')" 
                        ${currentPage === totalPages ? 'disabled' : ''}>
                    <i class="fas fa-chevron-right"></i>
                </button>
            </div>
            <div style="margin-top: 10px; color: #666;">
                Page ${currentPage} of ${totalPages}
            </div>
        `;
        
        pagination.innerHTML = paginationHTML;
    }

    static showAddCustomerModal() {
        const modal = document.getElementById('actionModal');
        const modalBody = document.getElementById('modalBody');
        const modalTitle = document.getElementById('modalTitle');
        
        modalTitle.textContent = 'Add New Customer';
        modalBody.innerHTML = `
            <div class="form-group">
                <label>Customer Name *</label>
                <input type="text" id="customerName" class="form-control" placeholder="Enter customer name" required>
            </div>
            <div class="form-group">
                <label>Phone Number *</label>
                <input type="tel" id="customerPhone" class="form-control" placeholder="Enter phone number" required>
            </div>
            <div class="form-group">
                <label>Email Address</label>
                <input type="email" id="customerEmail" class="form-control" placeholder="Enter email address">
            </div>
            <div class="form-group">
                <label>Address</label>
                <textarea id="customerAddress" class="form-control" rows="3" placeholder="Enter address"></textarea>
            </div>
            <div class="form-group">
                <label>Customer Type</label>
                <select id="customerType" class="form-control">
                    <option value="retail">Retail</option>
                    <option value="wholesale">Wholesale</option>
                    <option value="restaurant">Restaurant</option>
                    <option value="hotel">Hotel</option>
                </select>
            </div>
            <div class="form-group">
                <label>Credit Limit</label>
                <input type="number" id="creditLimit" class="form-control" value="0" min="0">
                <small>Set 0 for no credit limit</small>
            </div>
            <div class="form-group">
                <label>Initial Opening Balance</label>
                <input type="number" id="openingBalance" class="form-control" value="0" min="0">
                <small>Set if customer already has outstanding amount</small>
            </div>
        `;
        
        modal.classList.add('active');
        
        document.getElementById('confirmBtn').onclick = async () => {
            await this.addCustomer();
            modal.classList.remove('active');
        };
    }

    static async addCustomer() {
        const customerData = {
            name: document.getElementById('customerName').value.trim(),
            phone: document.getElementById('customerPhone').value.trim(),
            email: document.getElementById('customerEmail').value.trim() || null,
            address: document.getElementById('customerAddress').value.trim() || null,
            customerType: document.getElementById('customerType').value,
            creditLimit: parseFloat(document.getElementById('creditLimit').value) || 0,
            currentDebt: parseFloat(document.getElementById('openingBalance').value) || 0,
            totalPurchases: 0,
            totalSpent: 0,
            active: true,
            branch: authManager.userData.branch || 'main',
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            createdBy: authManager.currentUser.uid,
            createdByName: authManager.userData.name
        };
        
        if (!customerData.name || !customerData.phone) {
            toastr.error('Name and phone are required');
            return;
        }
        
        try {
            // Check if customer with same phone already exists
            const existingCustomer = await db.collection('customers')
                .where('phone', '==', customerData.phone)
                .where('branch', '==', customerData.branch)
                .get();
            
            if (!existingCustomer.empty) {
                toastr.error('Customer with this phone number already exists');
                return;
            }
            
            await db.collection('customers').add(customerData);
            
            // Log activity
            await db.collection('activities').add({
                userId: authManager.currentUser.uid,
                action: 'customer_created',
                details: { name: customerData.name, phone: customerData.phone },
                branch: customerData.branch,
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            toastr.success('Customer added successfully!');
            this.loadCustomerStats();
            this.loadCustomersTable();
            
        } catch (error) {
            console.error('Error adding customer:', error);
            toastr.error('Failed to add customer');
        }
    }

    static async viewCustomer(customerId) {
        try {
            const doc = await db.collection('customers').doc(customerId).get();
            if (!doc.exists) {
                toastr.error('Customer not found');
                return;
            }
            
            const customer = { id: doc.id, ...doc.data() };
            const modal = document.getElementById('actionModal');
            const modalBody = document.getElementById('modalBody');
            const modalTitle = document.getElementById('modalTitle');
            
            modalTitle.textContent = 'Customer Details';
            
            // Get customer's recent purchases
            const salesSnapshot = await db.collection('sales')
                .where('customerId', '==', customerId)
                .orderBy('timestamp', 'desc')
                .limit(10)
                .get();
            
            let salesHTML = '<h4 style="margin-top: 20px;">Recent Purchases</h4>';
            if (salesSnapshot.empty) {
                salesHTML += '<p>No purchases found</p>';
            } else {
                salesHTML += '<table style="width: 100%; border-collapse: collapse; margin-top: 10px;">';
                salesHTML += '<tr><th>Date</th><th>Amount</th><th>Type</th><th>Status</th></tr>';
                
                salesSnapshot.forEach(saleDoc => {
                    const sale = saleDoc.data();
                    const date = sale.timestamp ? 
                        new Date(sale.timestamp.toDate()).toLocaleDateString() : 'N/A';
                    
                    salesHTML += `
                        <tr>
                            <td>${date}</td>
                            <td>₹${sale.totalAmount || 0}</td>
                            <td>${sale.saleType}</td>
                            <td>${sale.paymentMethod}</td>
                        </tr>
                    `;
                });
                
                salesHTML += '</table>';
            }
            
            modalBody.innerHTML = `
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
                    <div>
                        <h4>Basic Information</h4>
                        <p><strong>Name:</strong> ${customer.name}</p>
                        <p><strong>Phone:</strong> ${customer.phone}</p>
                        <p><strong>Email:</strong> ${customer.email || 'N/A'}</p>
                        <p><strong>Type:</strong> ${customer.customerType}</p>
                        <p><strong>Status:</strong> ${customer.active !== false ? 'Active' : 'Inactive'}</p>
                    </div>
                    <div>
                        <h4>Financial Information</h4>
                        <p><strong>Total Purchases:</strong> ${customer.totalPurchases || 0}</p>
                        <p><strong>Total Spent:</strong> ₹${(customer.totalSpent || 0).toFixed(2)}</p>
                        <p><strong>Current Debt:</strong> ₹${(customer.currentDebt || 0).toFixed(2)}</p>
                        <p><strong>Credit Limit:</strong> ₹${(customer.creditLimit || 0).toFixed(2)}</p>
                        <p><strong>Available Credit:</strong> ₹${((customer.creditLimit || 0) - (customer.currentDebt || 0)).toFixed(2)}</p>
                    </div>
                </div>
                <div style="margin-top: 20px;">
                    <p><strong>Address:</strong><br>${customer.address || 'N/A'}</p>
                </div>
                ${salesHTML}
                <div style="margin-top: 20px; text-align: center;">
                    <button class="btn btn-primary" onclick="CustomersModule.editCustomer('${customerId}')">
                        <i class="fas fa-edit"></i> Edit Customer
                    </button>
                    <button class="btn" onclick="CustomersModule.viewCustomerHistory('${customerId}')" style="margin-left: 10px;">
                        <i class="fas fa-history"></i> Full History
                    </button>
                </div>
            `;
            
            modal.classList.add('active');
            
        } catch (error) {
            console.error('Error viewing customer:', error);
            toastr.error('Failed to load customer details');
        }
    }

    static async editCustomer(customerId) {
        try {
            const doc = await db.collection('customers').doc(customerId).get();
            if (!doc.exists) {
                toastr.error('Customer not found');
                return;
            }
            
            const customer = doc.data();
            const modal = document.getElementById('actionModal');
            const modalBody = document.getElementById('modalBody');
            const modalTitle = document.getElementById('modalTitle');
            
            modalTitle.textContent = 'Edit Customer';
            modalBody.innerHTML = `
                <div class="form-group">
                    <label>Customer Name *</label>
                    <input type="text" id="editCustomerName" class="form-control" 
                           value="${customer.name || ''}" required>
                </div>
                <div class="form-group">
                    <label>Phone Number *</label>
                    <input type="tel" id="editCustomerPhone" class="form-control" 
                           value="${customer.phone || ''}" required>
                </div>
                <div class="form-group">
                    <label>Email Address</label>
                    <input type="email" id="editCustomerEmail" class="form-control" 
                           value="${customer.email || ''}">
                </div>
                <div class="form-group">
                    <label>Address</label>
                    <textarea id="editCustomerAddress" class="form-control" rows="3">${customer.address || ''}</textarea>
                </div>
                <div class="form-group">
                    <label>Customer Type</label>
                    <select id="editCustomerType" class="form-control">
                        <option value="retail" ${customer.customerType === 'retail' ? 'selected' : ''}>Retail</option>
                        <option value="wholesale" ${customer.customerType === 'wholesale' ? 'selected' : ''}>Wholesale</option>
                        <option value="restaurant" ${customer.customerType === 'restaurant' ? 'selected' : ''}>Restaurant</option>
                        <option value="hotel" ${customer.customerType === 'hotel' ? 'selected' : ''}>Hotel</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Credit Limit</label>
                    <input type="number" id="editCreditLimit" class="form-control" 
                           value="${customer.creditLimit || 0}" min="0">
                </div>
                <div class="form-group">
                    <label>Status</label>
                    <select id="editCustomerStatus" class="form-control">
                        <option value="active" ${customer.active !== false ? 'selected' : ''}>Active</option>
                        <option value="inactive" ${customer.active === false ? 'selected' : ''}>Inactive</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Notes</label>
                    <textarea id="editCustomerNotes" class="form-control" rows="3">${customer.notes || ''}</textarea>
                </div>
            `;
            
            modal.classList.add('active');
            
            document.getElementById('confirmBtn').onclick = async () => {
                await this.updateCustomer(customerId);
                modal.classList.remove('active');
            };
            
        } catch (error) {
            console.error('Error editing customer:', error);
            toastr.error('Failed to load customer for editing');
        }
    }

    static async updateCustomer(customerId) {
        const updates = {
            name: document.getElementById('editCustomerName').value.trim(),
            phone: document.getElementById('editCustomerPhone').value.trim(),
            email: document.getElementById('editCustomerEmail').value.trim() || null,
            address: document.getElementById('editCustomerAddress').value.trim() || null,
            customerType: document.getElementById('editCustomerType').value,
            creditLimit: parseFloat(document.getElementById('editCreditLimit').value) || 0,
            active: document.getElementById('editCustomerStatus').value === 'active',
            notes: document.getElementById('editCustomerNotes').value.trim() || null,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedBy: authManager.currentUser.uid,
            updatedByName: authManager.userData.name
        };
        
        if (!updates.name || !updates.phone) {
            toastr.error('Name and phone are required');
            return;
        }
        
        try {
            await db.collection('customers').doc(customerId).update(updates);
            
            // Log activity
            await db.collection('activities').add({
                userId: authManager.currentUser.uid,
                action: 'customer_updated',
                details: { customerId, updates },
                branch: authManager.userData.branch || 'main',
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            toastr.success('Customer updated successfully!');
            this.loadCustomerStats();
            this.loadCustomersTable();
            
        } catch (error) {
            console.error('Error updating customer:', error);
            toastr.error('Failed to update customer');
        }
    }

    static async toggleCustomerStatus(customerId, isActive) {
        const confirmMessage = isActive ? 
            'Are you sure you want to deactivate this customer?' : 
            'Are you sure you want to activate this customer?';
        
        if (!confirm(confirmMessage)) return;
        
        try {
            await db.collection('customers').doc(customerId).update({
                active: !isActive,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            toastr.success(`Customer ${isActive ? 'deactivated' : 'activated'} successfully!`);
            this.loadCustomerStats();
            this.loadCustomersTable();
            
        } catch (error) {
            console.error('Error toggling customer status:', error);
            toastr.error('Failed to update customer status');
        }
    }

    static async exportCustomers() {
        try {
            const snapshot = await db.collection('customers')
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            const customers = [];
            snapshot.forEach(doc => {
                customers.push({ id: doc.id, ...doc.data() });
            });
            
            // Convert to CSV
            const csv = this.convertToCSV(customers);
            
            // Create download link
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `customers_${new Date().toISOString().split('T')[0]}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            
            toastr.success('Customers exported successfully!');
            
        } catch (error) {
            console.error('Error exporting customers:', error);
            toastr.error('Failed to export customers');
        }
    }

    static convertToCSV(customers) {
        const headers = ['Name', 'Phone', 'Email', 'Address', 'Customer Type', 
                        'Total Purchases', 'Current Debt', 'Credit Limit', 'Status', 'Created At'];
        
        let csv = headers.join(',') + '\n';
        
        customers.forEach(customer => {
            const row = [
                `"${customer.name || ''}"`,
                `"${customer.phone || ''}"`,
                `"${customer.email || ''}"`,
                `"${customer.address || ''}"`,
                `"${customer.customerType || ''}"`,
                customer.totalPurchases || 0,
                customer.currentDebt || 0,
                customer.creditLimit || 0,
                customer.active !== false ? 'Active' : 'Inactive',
                customer.createdAt ? new Date(customer.createdAt.toDate()).toLocaleDateString() : ''
            ];
            
            csv += row.join(',') + '\n';
        });
        
        return csv;
    }

    static initCustomerSearch() {
        let searchTimeout;
        document.getElementById('searchCustomers').addEventListener('input', (e) => {
            clearTimeout(searchTimeout);
            searchTimeout = setTimeout(() => {
                this.searchCustomers();
            }, 500);
        });
    }

    static searchCustomers() {
        const searchTerm = document.getElementById('searchCustomers').value.trim();
        const filter = document.getElementById('customerFilter').value;
        this.loadCustomersTable(1, filter, searchTerm);
    }

    static filterCustomers() {
        const filter = document.getElementById('customerFilter').value;
        const searchTerm = document.getElementById('searchCustomers').value.trim();
        this.loadCustomersTable(1, filter, searchTerm);
    }
}