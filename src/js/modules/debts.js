class DebtsModule {
    static async loadDebtsModule() {
        const mainContent = document.getElementById('mainContent');
        
        mainContent.innerHTML = `
            <h2 class="page-title">Debt Tracking</h2>
            
            <div style="display: flex; gap: 15px; margin-bottom: 20px; flex-wrap: wrap;">
                <button class="btn btn-primary" onclick="DebtsModule.showRecordPaymentModal()">
                    <i class="fas fa-money-bill-wave"></i> Record Payment
                </button>
                <button class="btn" onclick="DebtsModule.sendDebtReminders()">
                    <i class="fas fa-bell"></i> Send Reminders
                </button>
                <button class="btn" onclick="DebtsModule.exportDebtsReport()">
                    <i class="fas fa-file-export"></i> Export Report
                </button>
                <div style="flex-grow: 1; max-width: 200px;">
                    <select id="debtStatusFilter" class="form-control" onchange="DebtsModule.loadDebtsTable()">
                        <option value="all">All Debts</option>
                        <option value="pending">Pending</option>
                        <option value="overdue">Overdue</option>
                        <option value="paid">Paid</option>
                    </select>
                </div>
            </div>
            
            <div class="stats-cards" id="debtStats">
                <!-- Debt stats will be loaded here -->
            </div>
            
            <div style="margin-top: 30px;">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
                    <h3>Debt Records</h3>
                    <div>
                        <input type="date" id="debtDateFilter" class="form-control" 
                               style="display: inline-block; width: auto;" 
                               onchange="DebtsModule.loadDebtsTable()">
                    </div>
                </div>
                
                <div id="debtsTableContainer">
                    <div id="debtsTable"></div>
                    <div id="debtPagination" style="margin-top: 20px; text-align: center;"></div>
                </div>
            </div>
        `;
        
        await this.loadDebtStats();
        await this.loadDebtsTable();
        this.initDebtDateFilter();
    }

    static async loadDebtStats() {
        const debtStats = document.getElementById('debtStats');
        
        try {
            const today = new Date();
            const debtsSnapshot = await db.collection('debts')
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            let totalDebt = 0;
            let pendingDebt = 0;
            let overdueDebt = 0;
            let dueThisWeek = 0;
            
            debtsSnapshot.forEach(doc => {
                const debt = doc.data();
                totalDebt += debt.amount || 0;
                
                if (debt.status === 'pending') {
                    pendingDebt += debt.amount || 0;
                    
                    // Check if overdue
                    if (debt.dueDate) {
                        const dueDate = debt.dueDate.toDate();
                        if (dueDate < today) {
                            overdueDebt += debt.amount || 0;
                        }
                        
                        // Check if due this week
                        const oneWeekFromNow = new Date();
                        oneWeekFromNow.setDate(oneWeekFromNow.getDate() + 7);
                        if (dueDate <= oneWeekFromNow && dueDate >= today) {
                            dueThisWeek += debt.amount || 0;
                        }
                    }
                }
            });
            
            debtStats.innerHTML = `
                <div class="stat-card" style="border-top-color: #F44336">
                    <h3>Total Debt</h3>
                    <div class="value">₹${totalDebt.toFixed(2)}</div>
                    <i class="fas fa-money-bill-wave" style="color: #F44336; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #FF9800">
                    <h3>Pending Debt</h3>
                    <div class="value">₹${pendingDebt.toFixed(2)}</div>
                    <i class="fas fa-clock" style="color: #FF9800; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #C62828">
                    <h3>Overdue Debt</h3>
                    <div class="value">₹${overdueDebt.toFixed(2)}</div>
                    <i class="fas fa-exclamation-triangle" style="color: #C62828; margin-top: 10px; font-size: 24px;"></i>
                </div>
                <div class="stat-card" style="border-top-color: #2196F3">
                    <h3>Due This Week</h3>
                    <div class="value">₹${dueThisWeek.toFixed(2)}</div>
                    <i class="fas fa-calendar-week" style="color: #2196F3; margin-top: 10px; font-size: 24px;"></i>
                </div>
            `;
            
        } catch (error) {
            console.error('Error loading debt stats:', error);
        }
    }

    static async loadDebtsTable(page = 1) {
        const debtsTable = document.getElementById('debtsTable');
        const pagination = document.getElementById('debtPagination');
        
        const pageSize = 15;
        const statusFilter = document.getElementById('debtStatusFilter').value;
        const dateFilter = document.getElementById('debtDateFilter').value;
        
        try {
            let query = db.collection('debts')
                .where('branch', '==', authManager.userData.branch || 'main');
            
            // Apply status filter
            if (statusFilter !== 'all') {
                if (statusFilter === 'overdue') {
                    // We'll filter overdue client-side
                } else {
                    query = query.where('status', '==', statusFilter);
                }
            }
            
            // Apply date filter
            if (dateFilter) {
                const selectedDate = new Date(dateFilter);
                const startOfDay = new Date(selectedDate);
                startOfDay.setHours(0, 0, 0, 0);
                const endOfDay = new Date(selectedDate);
                endOfDay.setHours(23, 59, 59, 999);
                
                query = query.where('dueDate', '>=', startOfDay)
                            .where('dueDate', '<=', endOfDay);
            }
            
            // Get total count
            const countSnapshot = await query.get();
            const totalCount = countSnapshot.size;
            const totalPages = Math.ceil(totalCount / pageSize);
            
            // Get paginated data
            const snapshot = await query.orderBy('dueDate', 'asc')
                                       .limit(pageSize)
                                       .get();
            
            const debts = [];
            const today = new Date();
            
            snapshot.forEach(doc => {
                const debt = { id: doc.id, ...doc.data() };
                
                // Check if overdue for client-side filtering
                if (statusFilter === 'overdue') {
                    if (debt.status === 'pending' && debt.dueDate && 
                        debt.dueDate.toDate() < today) {
                        debts.push(debt);
                    }
                } else {
                    debts.push(debt);
                }
            });
            
            this.renderDebtsTable(debts);
            this.renderDebtPagination(page, totalPages);
            
        } catch (error) {
            console.error('Error loading debts:', error);
            debtsTable.innerHTML = '<p>Error loading debts. Please try again.</p>';
        }
    }

    static renderDebtsTable(debts) {
        const debtsTable = document.getElementById('debtsTable');
        
        if (debts.length === 0) {
            debtsTable.innerHTML = '<p>No debts found.</p>';
            return;
        }
        
        const today = new Date();
        
        let tableHTML = `
            <table class="data-table">
                <thead>
                    <tr>
                        <th>Customer</th>
                        <th>Amount</th>
                        <th>Due Date</th>
                        <th>Days Overdue</th>
                        <th>Status</th>
                        <th>Created</th>
                        <th>Actions</th>
                    </tr>
                </thead>
                <tbody>
        `;
        
        debts.forEach(debt => {
            const dueDate = debt.dueDate ? new Date(debt.dueDate.toDate()) : null;
            const createdDate = debt.createdAt ? new Date(debt.createdAt.toDate()) : null;
            let daysOverdue = 0;
            let statusColor = '#4CAF50'; // Paid - green
            
            if (debt.status === 'pending') {
                if (dueDate && dueDate < today) {
                    daysOverdue = Math.floor((today - dueDate) / (1000 * 60 * 60 * 24));
                    statusColor = '#F44336'; // Overdue - red
                } else {
                    statusColor = '#FF9800'; // Pending - orange
                }
            }
            
            tableHTML += `
                <tr>
                    <td>${debt.customerName || 'N/A'}</td>
                    <td style="font-weight: bold; color: ${statusColor}">
                        ₹${(debt.amount || 0).toFixed(2)}
                    </td>
                    <td>${dueDate ? dueDate.toLocaleDateString() : 'N/A'}</td>
                    <td style="color: ${daysOverdue > 0 ? '#F44336' : '#666'}">
                        ${daysOverdue > 0 ? `${daysOverdue} days` : 'Not due'}
                    </td>
                    <td>
                        <span style="padding: 4px 8px; border-radius: 12px; font-size: 12px; 
                              background-color: ${statusColor}20; color: ${statusColor};">
                            ${debt.status || 'pending'}
                        </span>
                    </td>
                    <td>${createdDate ? createdDate.toLocaleDateString() : 'N/A'}</td>
                    <td>
                        <button class="btn" onclick="DebtsModule.viewDebtDetails('${debt.id}')" 
                                style="padding: 5px 10px;" title="View Details">
                            <i class="fas fa-eye"></i>
                        </button>
                        ${debt.status === 'pending' ? `
                            <button class="btn" onclick="DebtsModule.recordPayment('${debt.id}')" 
                                    style="padding: 5px 10px; color: #4CAF50;" title="Record Payment">
                                <i class="fas fa-check-circle"></i>
                            </button>
                            <button class="btn" onclick="DebtsModule.sendReminder('${debt.id}')" 
                                    style="padding: 5px 10px; color: #2196F3;" title="Send Reminder">
                                <i class="fas fa-bell"></i>
                            </button>
                        ` : ''}
                    </td>
                </tr>
            `;
        });
        
        tableHTML += '</tbody></table>';
        debtsTable.innerHTML = tableHTML;
    }

    static renderDebtPagination(currentPage, totalPages) {
        const pagination = document.getElementById('debtPagination');
        
        if (totalPages <= 1) {
            pagination.innerHTML = '';
            return;
        }
        
        let paginationHTML = `
            <div style="display: inline-block;">
                <button class="btn" onclick="DebtsModule.loadDebtsTable(${currentPage - 1})" 
                        ${currentPage === 1 ? 'disabled' : ''}>
                    <i class="fas fa-chevron-left"></i>
                </button>
        `;
        
        const maxPages = 5;
        let startPage = Math.max(1, currentPage - Math.floor(maxPages / 2));
        let endPage = Math.min(totalPages, startPage + maxPages - 1);
        
        if (endPage - startPage + 1 < maxPages) {
            startPage = Math.max(1, endPage - maxPages + 1);
        }
        
        for (let i = startPage; i <= endPage; i++) {
            paginationHTML += `
                <button class="btn ${i === currentPage ? 'btn-primary' : ''}" 
                        onclick="DebtsModule.loadDebtsTable(${i})"
                        style="margin: 0 2px; min-width: 40px;">
                    ${i}
                </button>
            `;
        }
        
        paginationHTML += `
                <button class="btn" onclick="DebtsModule.loadDebtsTable(${currentPage + 1})" 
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

    static showRecordPaymentModal(debtId = null) {
        const modal = document.getElementById('actionModal');
        const modalBody = document.getElementById('modalBody');
        const modalTitle = document.getElementById('modalTitle');
        
        modalTitle.textContent = debtId ? 'Record Payment' : 'Record New Payment';
        
        modalBody.innerHTML = `
            <div class="form-group">
                <label>Select Customer</label>
                <select id="paymentCustomer" class="form-control" onchange="DebtsModule.loadCustomerDebts()">
                    <option value="">Select Customer</option>
                </select>
            </div>
            <div id="customerDebtsSection" style="display: none;">
                <h4>Outstanding Debts</h4>
                <div id="customerDebtsList"></div>
            </div>
            <div class="form-group">
                <label>Payment Amount *</label>
                <input type="number" id="paymentAmount" class="form-control" min="0" step="0.01" required>
            </div>
            <div class="form-group">
                <label>Payment Method *</label>
                <select id="paymentMethod" class="form-control">
                    <option value="cash">Cash</option>
                    <option value="bank_transfer">Bank Transfer</option>
                    <option value="cheque">Cheque</option>
                    <option value="mobile_money">Mobile Money</option>
                </select>
            </div>
            <div class="form-group">
                <label>Payment Date</label>
                <input type="date" id="paymentDate" class="form-control" value="${new Date().toISOString().split('T')[0]}">
            </div>
            <div class="form-group">
                <label>Reference/Notes</label>
                <input type="text" id="paymentReference" class="form-control" placeholder="Enter reference or notes">
            </div>
            ${debtId ? `<input type="hidden" id="debtId" value="${debtId}">` : ''}
        `;
        
        modal.classList.add('active');
        
        // Load customers
        this.loadCustomersForPayment();
        
        document.getElementById('confirmBtn').onclick = async () => {
            await this.processPayment(debtId);
            modal.classList.remove('active');
        };
    }

    static async loadCustomersForPayment() {
        try {
            const snapshot = await db.collection('customers')
                .where('branch', '==', authManager.userData.branch || 'main')
                .where('currentDebt', '>', 0)
                .get();
            
            const select = document.getElementById('paymentCustomer');
            select.innerHTML = '<option value="">Select Customer</option>';
            
            snapshot.forEach(doc => {
                const customer = doc.data();
                const option = document.createElement('option');
                option.value = doc.id;
                option.textContent = `${customer.name} - ₹${customer.currentDebt.toFixed(2)}`;
                select.appendChild(option);
            });
            
        } catch (error) {
            console.error('Error loading customers:', error);
        }
    }

    static async loadCustomerDebts() {
        const customerId = document.getElementById('paymentCustomer').value;
        
        if (!customerId) {
            document.getElementById('customerDebtsSection').style.display = 'none';
            return;
        }
        
        try {
            const debtsSnapshot = await db.collection('debts')
                .where('customerId', '==', customerId)
                .where('status', '==', 'pending')
                .orderBy('dueDate', 'asc')
                .get();
            
            const debtsList = document.getElementById('customerDebtsList');
            const debtsSection = document.getElementById('customerDebtsSection');
            
            if (debtsSnapshot.empty) {
                debtsList.innerHTML = '<p>No outstanding debts found.</p>';
                debtsSection.style.display = 'block';
                return;
            }
            
            let debtsHTML = '<table style="width: 100%; border-collapse: collapse;">';
            debtsHTML += '<tr><th>Due Date</th><th>Amount</th><th>Select</th></tr>';
            
            let totalDebt = 0;
            debtsSnapshot.forEach(doc => {
                const debt = doc.data();
                totalDebt += debt.amount || 0;
                
                const dueDate = debt.dueDate ? 
                    new Date(debt.dueDate.toDate()).toLocaleDateString() : 'N/A';
                
                debtsHTML += `
                    <tr>
                        <td>${dueDate}</td>
                        <td>₹${debt.amount.toFixed(2)}</td>
                        <td>
                            <input type="checkbox" class="debt-checkbox" 
                                   data-id="${doc.id}" data-amount="${debt.amount}"
                                   onchange="DebtsModule.updatePaymentAmount()">
                        </td>
                    </tr>
                `;
            });
            
            debtsHTML += '</table>';
            debtsHTML += `<p style="margin-top: 10px; font-weight: bold;">Total: ₹${totalDebt.toFixed(2)}</p>`;
            
            debtsList.innerHTML = debtsHTML;
            debtsSection.style.display = 'block';
            
        } catch (error) {
            console.error('Error loading customer debts:', error);
        }
    }

    static updatePaymentAmount() {
        const checkboxes = document.querySelectorAll('.debt-checkbox:checked');
        let total = 0;
        
        checkboxes.forEach(checkbox => {
            total += parseFloat(checkbox.dataset.amount);
        });
        
        document.getElementById('paymentAmount').value = total.toFixed(2);
    }

    static async processPayment(debtId = null) {
        const customerId = document.getElementById('paymentCustomer').value;
        const amount = parseFloat(document.getElementById('paymentAmount').value);
        const method = document.getElementById('paymentMethod').value;
        const paymentDate = document.getElementById('paymentDate').value;
        const reference = document.getElementById('paymentReference').value;
        
        if (!customerId || !amount || amount <= 0) {
            toastr.error('Please fill all required fields');
            return;
        }
        
        try {
            // Get customer details
            const customerDoc = await db.collection('customers').doc(customerId).get();
            if (!customerDoc.exists) {
                toastr.error('Customer not found');
                return;
            }
            
            const customer = customerDoc.data();
            const currentDebt = customer.currentDebt || 0;
            
            if (amount > currentDebt) {
                toastr.error('Payment amount cannot exceed current debt');
                return;
            }
            
            // Create payment record
            const paymentData = {
                customerId: customerId,
                customerName: customer.name,
                amount: amount,
                method: method,
                paymentDate: new Date(paymentDate),
                reference: reference || null,
                recordedBy: authManager.currentUser.uid,
                recordedByName: authManager.userData.name,
                branch: authManager.userData.branch || 'main',
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            };
            
            await db.collection('payments').add(paymentData);
            
            // Update customer debt
            const newDebt = currentDebt - amount;
            await db.collection('customers').doc(customerId).update({
                currentDebt: newDebt,
                lastPaymentDate: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            // Update specific debts if selected
            const selectedDebts = document.querySelectorAll('.debt-checkbox:checked');
            for (const checkbox of selectedDebts) {
                const debtId = checkbox.dataset.id;
                await db.collection('debts').doc(debtId).update({
                    status: 'paid',
                    paidAmount: parseFloat(checkbox.dataset.amount),
                    paymentDate: firebase.firestore.FieldValue.serverTimestamp(),
                    paymentReference: reference
                });
            }
            
            // Log activity
            await db.collection('activities').add({
                userId: authManager.currentUser.uid,
                action: 'payment_received',
                details: { customerId, customerName: customer.name, amount, method },
                branch: authManager.userData.branch || 'main',
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            toastr.success('Payment recorded successfully!');
            this.loadDebtStats();
            this.loadDebtsTable();
            
        } catch (error) {
            console.error('Error processing payment:', error);
            toastr.error('Failed to record payment');
        }
    }

    static async sendDebtReminders() {
        try {
            const today = new Date();
            const debtsSnapshot = await db.collection('debts')
                .where('branch', '==', authManager.userData.branch || 'main')
                .where('status', '==', 'pending')
                .where('dueDate', '<=', today)
                .get();
            
            if (debtsSnapshot.empty) {
                toastr.info('No overdue debts to send reminders for');
                return;
            }
            
            let sentCount = 0;
            const promises = [];
            
            debtsSnapshot.forEach(doc => {
                const debt = doc.data();
                const dueDate = debt.dueDate ? new Date(debt.dueDate.toDate()) : null;
                const daysOverdue = dueDate ? 
                    Math.floor((today - dueDate) / (1000 * 60 * 60 * 24)) : 0;
                
                // Create reminder
                const reminderData = {
                    debtId: doc.id,
                    customerId: debt.customerId,
                    customerName: debt.customerName,
                    amount: debt.amount,
                    daysOverdue: daysOverdue,
                    sentTo: debt.customerPhone || debt.customerEmail,
                    sentBy: authManager.currentUser.uid,
                    sentByName: authManager.userData.name,
                    branch: authManager.userData.branch || 'main',
                    timestamp: firebase.firestore.FieldValue.serverTimestamp()
                };
                
                promises.push(
                    db.collection('debtReminders').add(reminderData)
                );
                
                sentCount++;
            });
            
            await Promise.all(promises);
            
            toastr.success(`Sent ${sentCount} debt reminder(s)`);
            
            // Log activity
            await db.collection('activities').add({
                userId: authManager.currentUser.uid,
                action: 'debt_reminders_sent',
                details: { count: sentCount },
                branch: authManager.userData.branch || 'main',
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            
        } catch (error) {
            console.error('Error sending debt reminders:', error);
            toastr.error('Failed to send reminders');
        }
    }

    static async exportDebtsReport() {
        try {
            const snapshot = await db.collection('debts')
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            const debts = [];
            snapshot.forEach(doc => {
                debts.push({ id: doc.id, ...doc.data() });
            });
            
            // Convert to CSV
            const csv = this.convertToCSV(debts);
            
            // Create download link
            const blob = new Blob([csv], { type: 'text/csv' });
            const url = window.URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `debts_report_${new Date().toISOString().split('T')[0]}.csv`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            
            toastr.success('Debts report exported successfully!');
            
        } catch (error) {
            console.error('Error exporting debts report:', error);
            toastr.error('Failed to export report');
        }
    }

    static convertToCSV(debts) {
        const headers = ['Customer Name', 'Amount', 'Due Date', 'Status', 'Created At', 'Days Overdue'];
        
        let csv = headers.join(',') + '\n';
        const today = new Date();
        
        debts.forEach(debt => {
            const dueDate = debt.dueDate ? new Date(debt.dueDate.toDate()) : null;
            const createdDate = debt.createdAt ? new Date(debt.createdAt.toDate()) : null;
            let daysOverdue = 0;
            
            if (debt.status === 'pending' && dueDate && dueDate < today) {
                daysOverdue = Math.floor((today - dueDate) / (1000 * 60 * 60 * 24));
            }
            
            const row = [
                `"${debt.customerName || ''}"`,
                debt.amount || 0,
                dueDate ? dueDate.toLocaleDateString() : '',
                debt.status || '',
                createdDate ? createdDate.toLocaleDateString() : '',
                daysOverdue
            ];
            
            csv += row.join(',') + '\n';
        });
        
        return csv;
    }

    static initDebtDateFilter() {
        // Set default date to today
        document.getElementById('debtDateFilter').value = new Date().toISOString().split('T')[0];
    }

    static async viewDebtDetails(debtId) {
        try {
            const debtDoc = await db.collection('debts').doc(debtId).get();
            if (!debtDoc.exists) {
                toastr.error('Debt record not found');
                return;
            }
            
            const debt = { id: debtDoc.id, ...debtDoc.data() };
            const modal = document.getElementById('actionModal');
            const modalBody = document.getElementById('modalBody');
            const modalTitle = document.getElementById('modalTitle');
            
            modalTitle.textContent = 'Debt Details';
            
            const dueDate = debt.dueDate ? new Date(debt.dueDate.toDate()) : null;
            const createdDate = debt.createdAt ? new Date(debt.createdAt.toDate()) : null;
            const today = new Date();
            let daysOverdue = 0;
            
            if (debt.status === 'pending' && dueDate && dueDate < today) {
                daysOverdue = Math.floor((today - dueDate) / (1000 * 60 * 60 * 24));
            }
            
            modalBody.innerHTML = `
                <div style="display: grid; grid-template-columns: 1fr 1fr; gap: 20px;">
                    <div>
                        <h4>Debt Information</h4>
                        <p><strong>Customer:</strong> ${debt.customerName}</p>
                        <p><strong>Amount:</strong> ₹${debt.amount.toFixed(2)}</p>
                        <p><strong>Status:</strong> ${debt.status}</p>
                        <p><strong>Due Date:</strong> ${dueDate ? dueDate.toLocaleDateString() : 'N/A'}</p>
                    </div>
                    <div>
                        <h4>Additional Information</h4>
                        <p><strong>Created:</strong> ${createdDate ? createdDate.toLocaleDateString() : 'N/A'}</p>
                        <p><strong>Days Overdue:</strong> ${daysOverdue > 0 ? `${daysOverdue} days` : 'Not due'}</p>
                        <p><strong>Branch:</strong> ${debt.branch}</p>
                        <p><strong>Created By:</strong> ${debt.createdByName || 'N/A'}</p>
                    </div>
                </div>
                ${debt.notes ? `
                    <div style="margin-top: 20px;">
                        <h4>Notes</h4>
                        <p>${debt.notes}</p>
                    </div>
                ` : ''}
                <div style="margin-top: 20px; text-align: center;">
                    ${debt.status === 'pending' ? `
                        <button class="btn btn-primary" onclick="DebtsModule.recordPayment('${debt.id}')">
                            <i class="fas fa-check-circle"></i> Record Payment
                        </button>
                        <button class="btn" onclick="DebtsModule.sendReminder('${debt.id}')" style="margin-left: 10px;">
                            <i class="fas fa-bell"></i> Send Reminder
                        </button>
                    ` : `
                        <button class="btn" disabled>
                            <i class="fas fa-check"></i> Paid on ${debt.paymentDate ? 
                                new Date(debt.paymentDate.toDate()).toLocaleDateString() : 'N/A'}
                        </button>
                    `}
                </div>
            `;
            
            modal.classList.add('active');
            
        } catch (error) {
            console.error('Error viewing debt details:', error);
            toastr.error('Failed to load debt details');
        }
    }

    static async sendReminder(debtId) {
        try {
            const debtDoc = await db.collection('debts').doc(debtId).get();
            if (!debtDoc.exists) {
                toastr.error('Debt record not found');
                return;
            }
            
            const debt = debtDoc.data();
            const today = new Date();
            const dueDate = debt.dueDate ? new Date(debt.dueDate.toDate()) : null;
            const daysOverdue = dueDate ? 
                Math.floor((today - dueDate) / (1000 * 60 * 60 * 24)) : 0;
            
            // Create reminder
            const reminderData = {
                debtId: debtId,
                customerId: debt.customerId,
                customerName: debt.customerName,
                amount: debt.amount,
                daysOverdue: daysOverdue,
                sentTo: debt.customerPhone || debt.customerEmail,
                sentBy: authManager.currentUser.uid,
                sentByName: authManager.userData.name,
                branch: authManager.userData.branch || 'main',
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            };
            
            await db.collection('debtReminders').add(reminderData);
            
            toastr.success('Reminder sent successfully!');
            
            // Log activity
            await db.collection('activities').add({
                userId: authManager.currentUser.uid,
                action: 'debt_reminder_sent',
                details: { debtId, customerName: debt.customerName },
                branch: authManager.userData.branch || 'main',
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            
        } catch (error) {
            console.error('Error sending reminder:', error);
            toastr.error('Failed to send reminder');
        }
    }
}