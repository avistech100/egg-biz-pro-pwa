class CashModule {
  static async loadCashModule() {
    const mainContent = document.getElementById('mainContent');
    
    mainContent.innerHTML = `
      <h2 class="page-title">Cash Management</h2>
      
      <div style="display: flex; gap: 15px; margin-bottom: 20px; flex-wrap: wrap;">
        <button class="btn btn-primary" onclick="CashModule.showAddCashModal()">
          <i class="fas fa-plus"></i> Add Cash Entry
        </button>
        <button class="btn" onclick="CashModule.showTransferModal()">
          <i class="fas fa-exchange-alt"></i> Transfer Funds
        </button>
        <button class="btn" onclick="CashModule.showExpenseModal()">
          <i class="fas fa-minus-circle"></i> Add Expense
        </button>
        <button class="btn" onclick="CashModule.reconcileCash()">
          <i class="fas fa-check-double"></i> Reconcile
        </button>
      </div>
      
      <div class="stats-cards" id="cashStats">
        <!-- Cash stats will be loaded here -->
      </div>
      
      <div style="margin-top: 30px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 15px;">
          <h3>Cash Transactions</h3>
          <div>
            <input type="date" id="cashDateFilter" class="form-control" 
                   style="display: inline-block; width: auto;" 
                   onchange="CashModule.loadCashTransactions()">
          </div>
        </div>
        
        <div id="cashTableContainer">
          <div id="cashTransactionsTable"></div>
          <div id="cashPagination" style="margin-top: 20px; text-align: center;"></div>
        </div>
      </div>
    `;
    
    await this.loadCashStats();
    await this.loadCashTransactions();
    this.initCashDateFilter();
  }

  static async loadCashStats() {
    const cashStats = document.getElementById('cashStats');
    
    try {
      const cashDoc = await db.collection('cash').doc(authManager.userData.branch || 'main').get();
      const cashData = cashDoc.exists ? cashDoc.data() : { cashAtHand: 0, cashInAccount: 0 };
      
      cashStats.innerHTML = `
        <div class="stat-card" style="border-top-color: #4CAF50">
          <h3>Cash at Hand</h3>
          <div class="value">₹${(cashData.cashAtHand || 0).toLocaleString()}</div>
          <i class="fas fa-money-bill-wave" style="color: #4CAF50; margin-top: 10px; font-size: 24px;"></i>
        </div>
        <div class="stat-card" style="border-top-color: #2196F3">
          <h3>Cash in Account</h3>
          <div class="value">₹${(cashData.cashInAccount || 0).toLocaleString()}</div>
          <i class="fas fa-university" style="color: #2196F3; margin-top: 10px; font-size: 24px;"></i>
        </div>
        <div class="stat-card" style="border-top-color: #FF9800">
          <h3>Total Cash</h3>
          <div class="value">₹${((cashData.cashAtHand || 0) + (cashData.cashInAccount || 0)).toLocaleString()}</div>
          <i class="fas fa-wallet" style="color: #FF9800; margin-top: 10px; font-size: 24px;"></i>
        </div>
        <div class="stat-card" style="border-top-color: #9C27B0">
          <h3>Today's Flow</h3>
          <div class="value" id="todayCashFlow">₹0</div>
          <i class="fas fa-exchange-alt" style="color: #9C27B0; margin-top: 10px; font-size: 24px;"></i>
        </div>
      `;
      
      // Load today's cash flow
      await this.loadTodayCashFlow();
      
    } catch (error) {
      console.error('Error loading cash stats:', error);
    }
  }

  static async loadTodayCashFlow() {
    try {
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      
      const transactions = await db.collection('cash_transactions')
        .where('branch', '==', authManager.userData.branch || 'main')
        .where('timestamp', '>=', today)
        .get();
      
      let todayFlow = 0;
      transactions.forEach(doc => {
        const transaction = doc.data();
        if (transaction.type === 'sale' || transaction.type === 'deposit') {
          todayFlow += transaction.amount || 0;
        } else if (transaction.type === 'expense' || transaction.type === 'stock_purchase' || transaction.type === 'withdrawal') {
          todayFlow -= transaction.amount || 0;
        }
      });
      
      document.getElementById('todayCashFlow').textContent = `₹${todayFlow.toLocaleString()}`;
      
    } catch (error) {
      console.error('Error loading today cash flow:', error);
    }
  }

  static async updateCash(transaction) {
    try {
      const cashRef = db.collection('cash').doc(authManager.userData.branch || 'main');
      const cashDoc = await cashRef.get();
      const currentCash = cashDoc.exists ? cashDoc.data() : { cashAtHand: 0, cashInAccount: 0 };
      
      let updates = {};
      
      switch(transaction.type) {
        case 'sale':
          if (transaction.paymentMethod === 'cash') {
            updates.cashAtHand = (currentCash.cashAtHand || 0) + transaction.amount;
          } else if (transaction.paymentMethod === 'bank_transfer') {
            updates.cashInAccount = (currentCash.cashInAccount || 0) + transaction.amount;
          }
          break;
          
        case 'expense':
          if (transaction.paymentMethod === 'cash') {
            updates.cashAtHand = (currentCash.cashAtHand || 0) - transaction.amount;
          } else if (transaction.paymentMethod === 'bank_transfer') {
            updates.cashInAccount = (currentCash.cashInAccount || 0) - transaction.amount;
          }
          break;
          
        case 'stock_purchase':
          if (transaction.paymentMethod === 'cash') {
            updates.cashAtHand = (currentCash.cashAtHand || 0) - transaction.amount;
          } else if (transaction.paymentMethod === 'bank_transfer') {
            updates.cashInAccount = (currentCash.cashInAccount || 0) - transaction.amount;
          }
          break;
          
        case 'transfer':
          if (transaction.from === 'hand' && transaction.to === 'account') {
            updates.cashAtHand = (currentCash.cashAtHand || 0) - transaction.amount;
            updates.cashInAccount = (currentCash.cashInAccount || 0) + transaction.amount;
          } else if (transaction.from === 'account' && transaction.to === 'hand') {
            updates.cashInAccount = (currentCash.cashInAccount || 0) - transaction.amount;
            updates.cashAtHand = (currentCash.cashAtHand || 0) + transaction.amount;
          }
          break;
          
        case 'deposit':
          updates.cashAtHand = (currentCash.cashAtHand || 0) - transaction.amount;
          updates.cashInAccount = (currentCash.cashInAccount || 0) + transaction.amount;
          break;
          
        case 'withdrawal':
          updates.cashInAccount = (currentCash.cashInAccount || 0) - transaction.amount;
          updates.cashAtHand = (currentCash.cashAtHand || 0) + transaction.amount;
          break;
      }
      
      // Ensure cash doesn't go negative
      if ((updates.cashAtHand !== undefined && updates.cashAtHand < 0) || 
          (updates.cashInAccount !== undefined && updates.cashInAccount < 0)) {
        throw new Error('Insufficient funds');
      }
      
      updates.lastUpdated = firebase.firestore.FieldValue.serverTimestamp();
      
      await cashRef.set(updates, { merge: true });
      
      // Log transaction
      await db.collection('cash_transactions').add({
        ...transaction,
        branch: authManager.userData.branch || 'main',
        userId: authManager.currentUser.uid,
        userName: authManager.userData.name,
        timestamp: firebase.firestore.FieldValue.serverTimestamp(),
        beforeCashAtHand: currentCash.cashAtHand || 0,
        beforeCashInAccount: currentCash.cashInAccount || 0,
        afterCashAtHand: updates.cashAtHand !== undefined ? updates.cashAtHand : currentCash.cashAtHand || 0,
        afterCashInAccount: updates.cashInAccount !== undefined ? updates.cashInAccount : currentCash.cashInAccount || 0
      });
      
      return { success: true };
      
    } catch (error) {
      console.error('Error updating cash:', error);
      return { success: false, error: error.message };
    }
  }

  static async loadCashTransactions(page = 1) {
    const tableContainer = document.getElementById('cashTransactionsTable');
    const pagination = document.getElementById('cashPagination');
    
    const pageSize = 15;
    const startAt = (page - 1) * pageSize;
    const dateFilter = document.getElementById('cashDateFilter').value;
    
    try {
      let query = db.collection('cash_transactions')
        .where('branch', '==', authManager.userData.branch || 'main');
      
      // Apply date filter
      if (dateFilter) {
        const selectedDate = new Date(dateFilter);
        const startOfDay = new Date(selectedDate);
        startOfDay.setHours(0, 0, 0, 0);
        const endOfDay = new Date(selectedDate);
        endOfDay.setHours(23, 59, 59, 999);
        
        query = query.where('timestamp', '>=', startOfDay)
                    .where('timestamp', '<=', endOfDay);
      }
      
      // Get total count
      const countSnapshot = await query.get();
      const totalCount = countSnapshot.size;
      const totalPages = Math.ceil(totalCount / pageSize);
      
      // Get paginated data
      const snapshot = await query.orderBy('timestamp', 'desc')
                                 .limit(pageSize)
                                 .get();
      
      const transactions = [];
      snapshot.forEach(doc => {
        transactions.push({ id: doc.id, ...doc.data() });
      });
      
      this.renderCashTransactionsTable(transactions);
      this.renderCashPagination(page, totalPages);
      
    } catch (error) {
      console.error('Error loading cash transactions:', error);
      tableContainer.innerHTML = '<p>Error loading transactions. Please try again.</p>';
    }
  }

  static renderCashTransactionsTable(transactions) {
    const tableContainer = document.getElementById('cashTransactionsTable');
    
    if (transactions.length === 0) {
      tableContainer.innerHTML = '<p>No transactions found for selected date.</p>';
      return;
    }
    
    let tableHTML = `
      <table class="data-table">
        <thead>
          <tr>
            <th>Date & Time</th>
            <th>Type</th>
            <th>Description</th>
            <th>Amount</th>
            <th>Method</th>
            <th>Cash at Hand</th>
            <th>Cash in Account</th>
            <th>Recorded By</th>
          </tr>
        </thead>
        <tbody>
    `;
    
    transactions.forEach(transaction => {
      const date = transaction.timestamp ? 
        new Date(transaction.timestamp.toDate()).toLocaleString() : 'N/A';
      
      let amountClass = '';
      let amountSign = '';
      if (transaction.type === 'sale' || transaction.type === 'deposit') {
        amountClass = 'color: #4CAF50;';
        amountSign = '+';
      } else if (transaction.type === 'expense' || transaction.type === 'stock_purchase' || transaction.type === 'withdrawal') {
        amountClass = 'color: #F44336;';
        amountSign = '-';
      } else if (transaction.type === 'transfer') {
        amountClass = 'color: #2196F3;';
        amountSign = '↔';
      }
      
      tableHTML += `
        <tr>
          <td>${date}</td>
          <td>
            <span style="padding: 4px 8px; border-radius: 12px; font-size: 12px;
                  background-color: ${this.getTransactionColor(transaction.type)}20; 
                  color: ${this.getTransactionColor(transaction.type)};">
              ${this.getTransactionTypeName(transaction.type)}
            </span>
          </td>
          <td>${transaction.description || 'No description'}</td>
          <td style="${amountClass} font-weight: bold;">
            ${amountSign}₹${(transaction.amount || 0).toLocaleString()}
          </td>
          <td>${transaction.paymentMethod || 'N/A'}</td>
          <td>₹${(transaction.afterCashAtHand || 0).toLocaleString()}</td>
          <td>₹${(transaction.afterCashInAccount || 0).toLocaleString()}</td>
          <td>${transaction.userName || 'Unknown'}</td>
        </tr>
      `;
    });
    
    tableHTML += '</tbody></table>';
    tableContainer.innerHTML = tableHTML;
  }

  static getTransactionColor(type) {
    const colors = {
      sale: '#4CAF50',
      expense: '#F44336',
      stock_purchase: '#FF9800',
      transfer: '#2196F3',
      deposit: '#9C27B0',
      withdrawal: '#795548'
    };
    return colors[type] || '#666';
  }

  static getTransactionTypeName(type) {
    const names = {
      sale: 'Sale',
      expense: 'Expense',
      stock_purchase: 'Stock Purchase',
      transfer: 'Transfer',
      deposit: 'Deposit',
      withdrawal: 'Withdrawal'
    };
    return names[type] || type;
  }

  static showAddCashModal() {
    const modal = document.getElementById('actionModal');
    const modalBody = document.getElementById('modalBody');
    const modalTitle = document.getElementById('modalTitle');
    
    modalTitle.textContent = 'Add Cash Entry';
    modalBody.innerHTML = `
      <div class="form-group">
        <label>Transaction Type</label>
        <select id="cashTransactionType" class="form-control" onchange="CashModule.toggleCashFields()">
          <option value="deposit">Bank Deposit</option>
          <option value="withdrawal">Bank Withdrawal</option>
          <option value="expense">Expense</option>
          <option value="other">Other</option>
        </select>
      </div>
      
      <div class="form-group">
        <label>Amount *</label>
        <input type="number" id="cashAmount" class="form-control" min="0" step="0.01" required>
      </div>
      
      <div class="form-group">
        <label>Description</label>
        <input type="text" id="cashDescription" class="form-control" placeholder="Enter description">
      </div>
      
      <div class="form-group">
        <label>Payment Method</label>
        <select id="cashPaymentMethod" class="form-control">
          <option value="cash">Cash</option>
          <option value="bank_transfer">Bank Transfer</option>
          <option value="cheque">Cheque</option>
        </select>
      </div>
      
      <div id="cashReferenceField" class="form-group" style="display: none;">
        <label>Reference Number</label>
        <input type="text" id="cashReference" class="form-control" placeholder="Enter reference number">
      </div>
    `;
    
    modal.classList.add('active');
    
    document.getElementById('confirmBtn').onclick = async () => {
      await this.processCashEntry();
      modal.classList.remove('active');
    };
  }

  static showExpenseModal() {
    const modal = document.getElementById('actionModal');
    const modalBody = document.getElementById('modalBody');
    const modalTitle = document.getElementById('modalTitle');
    
    modalTitle.textContent = 'Add Expense';
    modalBody.innerHTML = `
      <div class="form-group">
        <label>Expense Type</label>
        <select id="expenseType" class="form-control">
          <option value="transport">Transport</option>
          <option value="utilities">Utilities</option>
          <option value="salaries">Salaries</option>
          <option value="maintenance">Maintenance</option>
          <option value="supplies">Supplies</option>
          <option value="other">Other</option>
        </select>
      </div>
      
      <div class="form-group">
        <label>Amount *</label>
        <input type="number" id="expenseAmount" class="form-control" min="0" step="0.01" required>
      </div>
      
      <div class="form-group">
        <label>Description</label>
        <input type="text" id="expenseDescription" class="form-control" placeholder="Enter description">
      </div>
      
      <div class="form-group">
        <label>Payment Method</label>
        <select id="expensePaymentMethod" class="form-control">
          <option value="cash">Cash</option>
          <option value="bank_transfer">Bank Transfer</option>
        </select>
      </div>
      
      <div class="form-group">
        <label>Receipt/Reference</label>
        <input type="text" id="expenseReference" class="form-control" placeholder="Enter receipt number">
      </div>
    `;
    
    modal.classList.add('active');
    
    document.getElementById('confirmBtn').onclick = async () => {
      await this.processExpense();
      modal.classList.remove('active');
    };
  }

  static showTransferModal() {
    const modal = document.getElementById('actionModal');
    const modalBody = document.getElementById('modalBody');
    const modalTitle = document.getElementById('modalTitle');
    
    modalTitle.textContent = 'Transfer Funds';
    modalBody.innerHTML = `
      <div class="form-group">
        <label>Transfer From</label>
        <select id="transferFrom" class="form-control">
          <option value="hand">Cash at Hand</option>
          <option value="account">Bank Account</option>
        </select>
      </div>
      
      <div class="form-group">
        <label>Transfer To</label>
        <select id="transferTo" class="form-control">
          <option value="account">Bank Account</option>
          <option value="hand">Cash at Hand</option>
        </select>
      </div>
      
      <div class="form-group">
        <label>Amount *</label>
        <input type="number" id="transferAmount" class="form-control" min="0" step="0.01" required>
      </div>
      
      <div class="form-group">
        <label>Purpose</label>
        <input type="text" id="transferPurpose" class="form-control" placeholder="Enter purpose">
      </div>
      
      <div class="form-group">
        <label>Reference Number</label>
        <input type="text" id="transferReference" class="form-control" placeholder="Enter reference number">
      </div>
    `;
    
    modal.classList.add('active');
    
    document.getElementById('confirmBtn').onclick = async () => {
      await this.processTransfer();
      modal.classList.remove('active');
    };
  }

  static toggleCashFields() {
    const type = document.getElementById('cashTransactionType').value;
    const referenceField = document.getElementById('cashReferenceField');
    
    if (type === 'deposit' || type === 'withdrawal') {
      referenceField.style.display = 'block';
    } else {
      referenceField.style.display = 'none';
    }
  }

  static async processCashEntry() {
    const type = document.getElementById('cashTransactionType').value;
    const amount = parseFloat(document.getElementById('cashAmount').value);
    const description = document.getElementById('cashDescription').value;
    const paymentMethod = document.getElementById('cashPaymentMethod').value;
    const reference = document.getElementById('cashReference').value;
    
    if (!amount || amount <= 0) {
      toastr.error('Please enter a valid amount');
      return;
    }
    
    try {
      const transaction = {
        type: type,
        amount: amount,
        description: description,
        paymentMethod: paymentMethod,
        reference: reference || null
      };
      
      const result = await this.updateCash(transaction);
      
      if (result.success) {
        toastr.success('Cash transaction recorded successfully!');
        this.loadCashStats();
        this.loadCashTransactions();
      } else {
        toastr.error('Failed to record transaction: ' + result.error);
      }
      
    } catch (error) {
      console.error('Error processing cash entry:', error);
      toastr.error('Failed to record transaction');
    }
  }

  static async processExpense() {
    const type = document.getElementById('expenseType').value;
    const amount = parseFloat(document.getElementById('expenseAmount').value);
    const description = document.getElementById('expenseDescription').value;
    const paymentMethod = document.getElementById('expensePaymentMethod').value;
    const reference = document.getElementById('expenseReference').value;
    
    if (!amount || amount <= 0) {
      toastr.error('Please enter a valid amount');
      return;
    }
    
    try {
      const transaction = {
        type: 'expense',
        amount: amount,
        description: `${type}: ${description}`,
        paymentMethod: paymentMethod,
        reference: reference || null,
        expenseType: type
      };
      
      const result = await this.updateCash(transaction);
      
      if (result.success) {
        // Also save to expenses collection
        await db.collection('expenses').add({
          type: type,
          amount: amount,
          description: description,
          paymentMethod: paymentMethod,
          reference: reference,
          branch: authManager.userData.branch || 'main',
          userId: authManager.currentUser.uid,
          userName: authManager.userData.name,
          timestamp: firebase.firestore.FieldValue.serverTimestamp()
        });
        
        toastr.success('Expense recorded successfully!');
        this.loadCashStats();
        this.loadCashTransactions();
      } else {
        toastr.error('Failed to record expense: ' + result.error);
      }
      
    } catch (error) {
      console.error('Error processing expense:', error);
      toastr.error('Failed to record expense');
    }
  }

  static async processTransfer() {
    const from = document.getElementById('transferFrom').value;
    const to = document.getElementById('transferTo').value;
    const amount = parseFloat(document.getElementById('transferAmount').value);
    const purpose = document.getElementById('transferPurpose').value;
    const reference = document.getElementById('transferReference').value;
    
    if (!amount || amount <= 0) {
      toastr.error('Please enter a valid amount');
      return;
    }
    
    if (from === to) {
      toastr.error('Cannot transfer to same account');
      return;
    }
    
    try {
      const transaction = {
        type: 'transfer',
        amount: amount,
        description: `Transfer: ${purpose}`,
        from: from,
        to: to,
        reference: reference || null
      };
      
      const result = await this.updateCash(transaction);
      
      if (result.success) {
        toastr.success('Funds transferred successfully!');
        this.loadCashStats();
        this.loadCashTransactions();
      } else {
        toastr.error('Failed to transfer funds: ' + result.error);
      }
      
    } catch (error) {
      console.error('Error processing transfer:', error);
      toastr.error('Failed to transfer funds');
    }
  }

  static async reconcileCash() {
    try {
      const cashDoc = await db.collection('cash').doc(authManager.userData.branch || 'main').get();
      const cashData = cashDoc.exists ? cashDoc.data() : { cashAtHand: 0, cashInAccount: 0 };
      
      const modal = document.getElementById('actionModal');
      const modalBody = document.getElementById('modalBody');
      const modalTitle = document.getElementById('modalTitle');
      
      modalTitle.textContent = 'Cash Reconciliation';
      modalBody.innerHTML = `
        <div class="form-group">
          <label>Actual Cash at Hand</label>
          <input type="number" id="actualCashAtHand" class="form-control" 
                 value="${cashData.cashAtHand || 0}" step="0.01">
        </div>
        
        <div class="form-group">
          <label>Actual Cash in Account</label>
          <input type="number" id="actualCashInAccount" class="form-control" 
                 value="${cashData.cashInAccount || 0}" step="0.01">
        </div>
        
        <div class="form-group">
          <label>Notes</label>
          <textarea id="reconcileNotes" class="form-control" rows="3" placeholder="Enter reconciliation notes"></textarea>
        </div>
        
        <div style="background: #FFF9C4; padding: 15px; border-radius: 8px; margin-top: 20px;">
          <p><strong>Current System Balance:</strong></p>
          <p>Cash at Hand: ₹${(cashData.cashAtHand || 0).toLocaleString()}</p>
          <p>Cash in Account: ₹${(cashData.cashInAccount || 0).toLocaleString()}</p>
          <p>Total: ₹${((cashData.cashAtHand || 0) + (cashData.cashInAccount || 0)).toLocaleString()}</p>
        </div>
      `;
      
      modal.classList.add('active');
      
      document.getElementById('confirmBtn').onclick = async () => {
        await this.processReconciliation(cashData);
        modal.classList.remove('active');
      };
      
    } catch (error) {
      console.error('Error starting reconciliation:', error);
      toastr.error('Failed to start reconciliation');
    }
  }

  static async processReconciliation(currentCash) {
    const actualCashAtHand = parseFloat(document.getElementById('actualCashAtHand').value);
    const actualCashInAccount = parseFloat(document.getElementById('actualCashInAccount').value);
    const notes = document.getElementById('reconcileNotes').value;
    
    const handDifference = actualCashAtHand - (currentCash.cashAtHand || 0);
    const accountDifference = actualCashInAccount - (currentCash.cashInAccount || 0);
    
    try {
      // Update cash balances
      await db.collection('cash').doc(authManager.userData.branch || 'main').set({
        cashAtHand: actualCashAtHand,
        cashInAccount: actualCashInAccount,
        lastReconciled: firebase.firestore.FieldValue.serverTimestamp(),
        lastUpdated: firebase.firestore.FieldValue.serverTimestamp()
      }, { merge: true });
      
      // Log reconciliation
      await db.collection('cash_reconciliations').add({
        branch: authManager.userData.branch || 'main',
        previousCashAtHand: currentCash.cashAtHand || 0,
        previousCashInAccount: currentCash.cashInAccount || 0,
        actualCashAtHand: actualCashAtHand,
        actualCashInAccount: actualCashInAccount,
        handDifference: handDifference,
        accountDifference: accountDifference,
        notes: notes,
        reconciledBy: authManager.currentUser.uid,
        reconciledByName: authManager.userData.name,
        timestamp: firebase.firestore.FieldValue.serverTimestamp()
      });
      
      // If there are differences, create adjustment transactions
      if (handDifference !== 0) {
        await db.collection('cash_transactions').add({
          type: handDifference > 0 ? 'deposit' : 'withdrawal',
          amount: Math.abs(handDifference),
          description: `Reconciliation adjustment: ${handDifference > 0 ? 'Excess' : 'Shortage'} cash at hand`,
          paymentMethod: 'cash',
          branch: authManager.userData.branch || 'main',
          userId: authManager.currentUser.uid,
          userName: authManager.userData.name,
          timestamp: firebase.firestore.FieldValue.serverTimestamp(),
          isAdjustment: true,
          reconciliationNotes: notes
        });
      }
      
      if (accountDifference !== 0) {
        await db.collection('cash_transactions').add({
          type: accountDifference > 0 ? 'deposit' : 'withdrawal',
          amount: Math.abs(accountDifference),
          description: `Reconciliation adjustment: ${accountDifference > 0 ? 'Excess' : 'Shortage'} in account`,
          paymentMethod: 'bank_transfer',
          branch: authManager.userData.branch || 'main',
          userId: authManager.currentUser.uid,
          userName: authManager.userData.name,
          timestamp: firebase.firestore.FieldValue.serverTimestamp(),
          isAdjustment: true,
          reconciliationNotes: notes
        });
      }
      
      toastr.success('Cash reconciled successfully!');
      this.loadCashStats();
      this.loadCashTransactions();
      
    } catch (error) {
      console.error('Error processing reconciliation:', error);
      toastr.error('Failed to reconcile cash');
    }
  }

  static initCashDateFilter() {
    document.getElementById('cashDateFilter').value = new Date().toISOString().split('T')[0];
  }

  static renderCashPagination(currentPage, totalPages) {
    const pagination = document.getElementById('cashPagination');
    
    if (totalPages <= 1) {
      pagination.innerHTML = '';
      return;
    }
    
    let paginationHTML = `
      <div style="display: inline-block;">
        <button class="btn" onclick="CashModule.loadCashTransactions(${currentPage - 1})" 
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
                onclick="CashModule.loadCashTransactions(${i})"
                style="margin: 0 2px; min-width: 40px;">
          ${i}
        </button>
      `;
    }
    
    paginationHTML += `
        <button class="btn" onclick="CashModule.loadCashTransactions(${currentPage + 1})" 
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
}