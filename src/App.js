import { onAuthStateChanged } from './firebase/config.js';
import { offlineDB } from './services/offlineDB.js';
import { networkManager } from './services/networkManager.js';
import './styles/main.css';

class EggBusinessApp {
  constructor() {
    this.currentUser = null;
    this.userRole = null;
    this.init();
  }
  
  async init() {
    // Initialize network detection
    networkManager.init();
    
    // Check auth state
    onAuthStateChanged(auth, async (user) => {
      if (user) {
        this.currentUser = user;
        await this.loadUserRole(user.uid);
        this.showDashboard();
      } else {
        this.showLogin();
      }
    });
    
    // Process sync queue periodically
    setInterval(() => {
      if (networkManager.isOnline()) {
        offlineDB.processQueue();
      }
    }, 30000); // Every 30 seconds
    
    // Register service worker
    this.registerServiceWorker();
  }
  
  async loadUserRole(uid) {
    // Load from Firestore or local cache
    const userDoc = await db.collection('users').doc(uid).get();
    if (userDoc.exists) {
      this.userRole = userDoc.data().role;
    }
  }
  
  showLogin() {
    document.getElementById('app').innerHTML = `
      <div class="login-container">
        <div class="login-card">
          <div class="logo">
            <i class="icon-egg"></i>
            <h1>Egg Business Pro</h1>
            <p class="tagline">Crack into profits!</p>
          </div>
          <form id="loginForm">
            <div class="input-group">
              <input type="email" id="email" placeholder="Email" required>
            </div>
            <div class="input-group">
              <input type="password" id="password" placeholder="Password" required>
            </div>
            <button type="submit" class="btn-primary">Login</button>
          </form>
          <div class="network-status offline" id="networkStatus">
            <i class="icon-wifi-off"></i> Offline Mode
          </div>
        </div>
      </div>
    `;
    
    document.getElementById('loginForm').addEventListener('submit', this.handleLogin);
  }
  
  async handleLogin(e) {
    e.preventDefault();
    const email = document.getElementById('email').value;
    const password = document.getElementById('password').value;
    
    try {
      await signInWithEmailAndPassword(auth, email, password);
    } catch (error) {
      alert('Login failed: ' + error.message);
    }
  }
  
  showDashboard() {
    const dashboardHTML = `
      <div class="app-container">
        <!-- Sidebar -->
        <nav class="sidebar">
          <div class="sidebar-header">
            <i class="icon-egg"></i>
            <h2>EggBiz</h2>
          </div>
          <ul class="sidebar-menu">
            <li><a href="#dashboard"><i class="icon-dashboard"></i> Dashboard</a></li>
            <li><a href="#sales"><i class="icon-sales"></i> Sales</a></li>
            <li><a href="#inventory"><i class="icon-inventory"></i> Inventory</a></li>
            <li><a href="#customers"><i class="icon-customers"></i> Customers</a></li>
            <li><a href="#debts"><i class="icon-debts"></i> Debts</a></li>
            <li><a href="#reports"><i class="icon-reports"></i> Reports</a></li>
            ${this.userRole === 'admin' || this.userRole === 'manager' ? `
              <li><a href="#expenses"><i class="icon-expenses"></i> Expenses</a></li>
              <li><a href="#staff"><i class="icon-staff"></i> Staff</a></li>
            ` : ''}
          </ul>
          <div class="user-info">
            <div class="user-avatar">${this.currentUser.email.charAt(0).toUpperCase()}</div>
            <div class="user-details">
              <span class="user-name">${this.currentUser.email}</span>
              <span class="user-role">${this.userRole}</span>
            </div>
            <button id="logoutBtn" class="btn-logout">
              <i class="icon-logout"></i>
            </button>
          </div>
        </nav>
        
        <!-- Main Content -->
        <main class="main-content">
          <header class="top-bar">
            <div class="breadcrumb">Dashboard</div>
            <div class="header-actions">
              <div class="network-indicator ${networkManager.isOnline() ? 'online' : 'offline'}">
                <i class="icon-${networkManager.isOnline() ? 'wifi' : 'wifi-off'}"></i>
                ${networkManager.isOnline() ? 'Online' : 'Offline'}
              </div>
              <button class="btn-notification">
                <i class="icon-bell"></i>
                <span class="badge">3</span>
              </button>
            </div>
          </header>
          
          <!-- Dashboard Content -->
          <div id="dashboardContent">
            <div class="stats-grid">
              <div class="stat-card">
                <i class="icon-crate"></i>
                <h3>Today's Sales</h3>
                <p class="stat-value" id="todaySales">₦0</p>
              </div>
              <div class="stat-card">
                <i class="icon-egg"></i>
                <h3>Available Stock</h3>
                <p class="stat-value" id="availableStock">0 Crates</p>
              </div>
              <div class="stat-card">
                <i class="icon-debt"></i>
                <h3>Pending Debts</h3>
                <p class="stat-value" id="pendingDebts">₦0</p>
              </div>
              <div class="stat-card">
                <i class="icon-profit"></i>
                <h3>Today's Profit</h3>
                <p class="stat-value" id="todayProfit">₦0</p>
              </div>
            </div>
            
            <!-- Quick Actions -->
            <div class="quick-actions">
              <button class="quick-btn" onclick="app.quickSale()">
                <i class="icon-add-sale"></i>
                <span>New Sale</span>
              </button>
              <button class="quick-btn" onclick="app.quickStock()">
                <i class="icon-add-stock"></i>
                <span>Add Stock</span>
              </button>
              <button class="quick-btn" onclick="app.quickExpense()">
                <i class="icon-add-expense"></i>
                <span>Record Expense</span>
              </button>
            </div>
            
            <!-- Charts -->
            <div class="charts-grid">
              <div class="chart-container">
                <canvas id="salesChart"></canvas>
              </div>
              <div class="chart-container">
                <canvas id="inventoryChart"></canvas>
              </div>
            </div>
          </div>
        </main>
        
        <!-- Floating Action Button -->
        <button class="fab" onclick="app.quickSale()">
          <i class="icon-add"></i>
        </button>
      </div>
    `;
    
    document.getElementById('app').innerHTML = dashboardHTML;
    document.getElementById('logoutBtn').addEventListener('click', this.handleLogout);
    
    // Load dashboard data
    this.loadDashboardData();
  }
  
  async loadDashboardData() {
    // Load data from local DB or Firestore
    const today = new Date().toISOString().split('T')[0];
    
    // Today's sales
    const todaySales = await offlineDB.sales
      .where('date').equals(today)
      .toArray();
    
    const totalSales = todaySales.reduce((sum, sale) => sum + sale.total, 0);
    document.getElementById('todaySales').textContent = `₦${totalSales.toLocaleString()}`;
    
    // Update other stats similarly
  }
  
  quickSale() {
    // Open quick sale modal
    this.showSaleModal();
  }
  
  showSaleModal() {
    const modalHTML = `
      <div class="modal-overlay" id="saleModal">
        <div class="modal">
          <div class="modal-header">
            <h3>Quick Sale</h3>
            <button class="modal-close">&times;</button>
          </div>
          <div class="modal-body">
            <form id="saleForm">
              <div class="form-group">
                <label>Customer</label>
                <select id="customerSelect">
                  <option value="">Walk-in Customer</option>
                </select>
              </div>
              <div class="form-group">
                <label>Sale Type</label>
                <select id="saleType">
                  <option value="crate">By Crate</option>
                  <option value="piece">By Piece</option>
                </select>
              </div>
              <div class="form-group">
                <label>Quantity</label>
                <input type="number" id="quantity" min="1" value="1">
              </div>
              <div class="form-group">
                <label>Price per Unit</label>
                <input type="number" id="unitPrice" step="0.01">
              </div>
              <div class="form-group">
                <label>Payment Method</label>
                <select id="paymentMethod">
                  <option value="cash">Cash</option>
                  <option value="transfer">Transfer</option>
                  <option value="credit">Credit</option>
                </select>
              </div>
              <div class="form-row">
                <div class="calc-widget">
                  <div class="calc-display" id="calcDisplay">0</div>
                  <div class="calc-buttons">
                    <button type="button" class="calc-btn" data-value="1">1</button>
                    <button type="button" class="calc-btn" data-value="2">2</button>
                    <button type="button" class="calc-btn" data-value="3">3</button>
                    <button type="button" class="calc-btn" data-value="C">C</button>
                    <button type="button" class="calc-btn" data-value="4">4</button>
                    <button type="button" class="calc-btn" data-value="5">5</button>
                    <button type="button" class="calc-btn" data-value="6">6</button>
                    <button type="button" class="calc-btn" data-value="+">+</button>
                    <button type="button" class="calc-btn" data-value="7">7</button>
                    <button type="button" class="calc-btn" data-value="8">8</button>
                    <button type="button" class="calc-btn" data-value="9">9</button>
                    <button type="button" class="calc-btn" data-value="-">-</button>
                    <button type="button" class="calc-btn" data-value="0">0</button>
                    <button type="button" class="calc-btn" data-value=".">.</button>
                    <button type="button" class="calc-btn" data-value="=">=</button>
                    <button type="button" class="calc-btn" data-value="*">×</button>
                  </div>
                </div>
              </div>
            </form>
          </div>
          <div class="modal-footer">
            <button class="btn-secondary" onclick="app.closeModal()">Cancel</button>
            <button class="btn-primary" onclick="app.submitSale()">Complete Sale</button>
          </div>
        </div>
      </div>
    `;
    
    document.body.insertAdjacentHTML('beforeend', modalHTML);
    this.initCalculator();
  }
  
  initCalculator() {
    document.querySelectorAll('.calc-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const value = e.target.dataset.value;
        const display = document.getElementById('calcDisplay');
        
        if (value === 'C') {
          display.textContent = '0';
        } else if (value === '=') {
          try {
            display.textContent = eval(display.textContent);
          } catch {
            display.textContent = 'Error';
          }
        } else {
          if (display.textContent === '0') {
            display.textContent = value;
          } else {
            display.textContent += value;
          }
        }
      });
    });
  }
  
  async submitSale() {
    const saleData = {
      id: Date.now().toString(),
      customerId: document.getElementById('customerSelect').value,
      type: document.getElementById('saleType').value,
      quantity: parseInt(document.getElementById('quantity').value),
      unitPrice: parseFloat(document.getElementById('unitPrice').value),
      paymentMethod: document.getElementById('paymentMethod').value,
      total: parseInt(document.getElementById('quantity').value) * 
             parseFloat(document.getElementById('unitPrice').value),
      date: new Date().toISOString(),
      userId: this.currentUser.uid,
      status: 'completed',
      synced: false
    };
    
    // Save locally
    await offlineDB.sales.add(saleData);
    
    // Add to sync queue
    await offlineDB.addToQueue('sales', saleData.id, 'create', saleData);
    
    // Update inventory
    await this.updateInventory(saleData);
    
    // Close modal
    this.closeModal();
    
    // Show success message
    this.showToast('Sale recorded successfully!', 'success');
  }
  
  async updateInventory(saleData) {
    const piecesPerCrate = 30; // Configurable
    
    if (saleData.type === 'crate') {
      const stockReduction = saleData.quantity * piecesPerCrate;
      // Update inventory record
    } else {
      // Update by pieces
    }
    
    // Add to sync queue
    await offlineDB.addToQueue('inventory', `adjust-${Date.now()}`, 'update', {
      type: 'sale',
      quantity: -saleData.quantity,
      date: new Date().toISOString()
    });
  }
  
  registerServiceWorker() {
    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('/service-worker.js')
          .then(registration => {
            console.log('ServiceWorker registered:', registration);
            
            // Check for updates
            registration.addEventListener('updatefound', () => {
              const newWorker = registration.installing;
              newWorker.addEventListener('statechange', () => {
                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                  // New update available
                  this.showUpdateNotification();
                }
              });
            });
          })
          .catch(error => {
            console.log('ServiceWorker registration failed:', error);
          });
      });
    }
  }
  
  showUpdateNotification() {
    if (confirm('New version available. Reload to update?')) {
      window.location.reload();
    }
  }
  
  handleLogout() {
    signOut(auth);
  }
}

// Initialize app
const app = new EggBusinessApp();
window.app = app; // Make accessible globally