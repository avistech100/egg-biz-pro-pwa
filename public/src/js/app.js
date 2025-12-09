class EggBusinessApp {
    constructor() {
        this.init();
    }

    init() {
        this.initEventListeners();
        this.initNetworkDetection();
        this.initServiceWorker();
        this.initNotifications();
        this.checkAuthState();
        
        // Initialize toastr
        toastr.options = {
            positionClass: 'toast-top-right',
            progressBar: true,
            timeOut: 3000,
            extendedTimeOut: 1000
        };
    }

    initEventListeners() {
        // Login/Register buttons
        document.getElementById('loginBtn').addEventListener('click', () => this.handleLogin());
        document.getElementById('registerBtn').addEventListener('click', () => this.handleRegister());
        document.getElementById('showRegister').addEventListener('click', (e) => {
            e.preventDefault();
            this.toggleAuthForms();
        });
        document.getElementById('showLogin').addEventListener('click', (e) => {
            e.preventDefault();
            this.toggleAuthForms();
        });

        // Role selection
        document.querySelectorAll('.role-option').forEach(option => {
            option.addEventListener('click', () => {
                document.querySelectorAll('.role-option').forEach(opt => 
                    opt.classList.remove('selected'));
                option.classList.add('selected');
                document.getElementById('selectedRole').value = 
                    option.getAttribute('data-role');
            });
        });

        // App controls
        document.getElementById('menuToggle').addEventListener('click', () => 
            this.toggleSidebar());
        document.getElementById('logoutBtn').addEventListener('click', () => 
            this.handleLogout());
        document.getElementById('closeModal').addEventListener('click', () => 
            this.closeModal());
        document.getElementById('cancelBtn').addEventListener('click', () => 
            this.closeModal());
        document.getElementById('floatingBtn').addEventListener('click', () => 
            this.handleFloatingAction());

        // Close sidebar when clicking outside
        document.addEventListener('click', (event) => {
            const sidebar = document.getElementById('sidebar');
            const menuToggle = document.getElementById('menuToggle');
            
            if (!sidebar.contains(event.target) && 
                !menuToggle.contains(event.target) && 
                sidebar.classList.contains('active')) {
                this.toggleSidebar();
            }
        });
    }

    async handleLogin() {
        const email = document.getElementById('loginEmail').value;
        const password = document.getElementById('loginPassword').value;
        
        if (!email || !password) {
            this.showAuthMessage('Please fill all fields', 'error');
            return;
        }

        const result = await authManager.login(email, password);
        
        if (result.success) {
            this.showAuthMessage('Login successful!', 'success');
            // Log activity
            await db.collection('activities').add({
                userId: result.user.uid,
                action: 'login',
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
        } else {
            this.showAuthMessage(result.error, 'error');
        }
    }

    async handleRegister() {
        const name = document.getElementById('registerName').value;
        const email = document.getElementById('registerEmail').value;
        const password = document.getElementById('registerPassword').value;
        const role = document.getElementById('selectedRole').value;
        
        if (!name || !email || !password) {
            this.showAuthMessage('Please fill all fields', 'error');
            return;
        }

        const result = await authManager.register(name, email, password, role);
        
        if (result.success) {
            this.showAuthMessage('Registration successful!', 'success');
        } else {
            this.showAuthMessage(result.error, 'error');
        }
    }

    async handleLogout() {
        const result = await authManager.logout();
        if (result.success) {
            toastr.success('Logged out successfully');
        } else {
            toastr.error('Logout failed: ' + result.error);
        }
    }

    toggleAuthForms() {
        const loginForm = document.getElementById('loginForm');
        const registerForm = document.getElementById('registerForm');
        const authMessage = document.getElementById('authMessage');
        
        loginForm.classList.toggle('hidden');
        registerForm.classList.toggle('hidden');
        authMessage.classList.add('hidden');
        
        // Clear messages
        this.showAuthMessage('', '');
    }

    showAuthMessage(message, type) {
        const authMessage = document.getElementById('authMessage');
        authMessage.textContent = message;
        authMessage.className = '';
        
        if (type === 'error') {
            authMessage.style.backgroundColor = '#FFEBEE';
            authMessage.style.color = '#C62828';
            authMessage.style.border = '1px solid #FFCDD2';
        } else if (type === 'success') {
            authMessage.style.backgroundColor = '#E8F5E9';
            authMessage.style.color = '#2E7D32';
            authMessage.style.border = '1px solid #C8E6C9';
        }
        
        authMessage.classList.remove('hidden');
    }

    toggleSidebar() {
        document.getElementById('sidebar').classList.toggle('active');
    }

    closeModal() {
        document.getElementById('actionModal').classList.remove('active');
    }

    handleFloatingAction() {
        // Show appropriate action based on user role
        const role = authManager.userRole;
        
        switch(role) {
            case 'sales':
                authManager.showNewSaleModal();
                break;
            case 'manager':
                authManager.showAddStockModal();
                break;
            case 'admin':
                SettingsModule.showAddUserModal();
                break;
            default:
                authManager.showNewSaleModal();
        }
    }

    initNetworkDetection() {
        const networkStatus = document.getElementById('networkStatus');
        
        const updateNetworkStatus = () => {
            if (navigator.onLine) {
                networkStatus.className = 'network-status online';
                networkStatus.innerHTML = '<i class="fas fa-wifi"></i> <span>Online</span>';
                this.syncOfflineData();
            } else {
                networkStatus.className = 'network-status offline';
                networkStatus.innerHTML = '<i class="fas fa-wifi-slash"></i> <span>Offline</span>';
                toastr.info('You are offline. Data will sync when back online.');
            }
        };

        window.addEventListener('online', updateNetworkStatus);
        window.addEventListener('offline', updateNetworkStatus);
        updateNetworkStatus();
    }

    async syncOfflineData() {
        try {
            // Check localStorage for offline data
            const offlineQueue = JSON.parse(localStorage.getItem('offlineQueue') || '[]');
            
            if (offlineQueue.length > 0) {
                toastr.info(`Syncing ${offlineQueue.length} offline records...`);
                
                for (const item of offlineQueue) {
                    await this.syncSingleItem(item);
                }
                
                // Clear offline queue
                localStorage.removeItem('offlineQueue');
                toastr.success('Offline data synced successfully!');
            }
        } catch (error) {
            console.error('Error syncing offline data:', error);
            toastr.error('Failed to sync some offline data');
        }
    }

    async syncSingleItem(item) {
        try {
            // Add to appropriate Firestore collection
            await db.collection(item.collection).add({
                ...item.data,
                synced: true,
                offlineTimestamp: item.timestamp,
                syncTimestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
        } catch (error) {
            console.error('Error syncing item:', error);
            throw error;
        }
    }

    initServiceWorker() {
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
                                    toastr.info('New version available! Refresh to update.');
                                }
                            });
                        });
                    })
                    .catch(error => {
                        console.error('ServiceWorker registration failed:', error);
                        toastr.error('Service worker registration failed. Some features may not work offline.');
                    });
            });
        }
    }

    initNotifications() {
        if ('Notification' in window) {
            if (Notification.permission === 'default') {
                // Don't request immediately, wait for user action
            }
        }
    }

    async checkAuthState() {
        // Check if user was previously logged in
        const lastUser = localStorage.getItem('lastUser');
        if (lastUser) {
            // Auto-login could be implemented here
        }
    }
}

// Initialize the app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.app = new EggBusinessApp();
});