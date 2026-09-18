class EggBusinessApp {
    constructor() {
        this.init();
    }

    init() {
        this.initEventListeners();
        this.initNetworkDetection();
        this.initServiceWorker();
        this.initNotifications();
        
        // 初始化 toastr
        toastr.options = {
            positionClass: 'toast-top-right',
            progressBar: true,
            timeOut: 3000,
            extendedTimeOut: 1000,
            closeButton: true,
            newestOnTop: true
        };
        
        console.log('EggBiz Pro initialized');
    }

    initEventListeners() {
        // 登录按钮
        document.getElementById('loginBtn').addEventListener('click', () => this.handleLogin());
        
        // 移除注册相关的事件监听器（无注册功能）
        
        // 应用控制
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

        // 点击外部关闭侧边栏
        document.addEventListener('click', (event) => {
            const sidebar = document.getElementById('sidebar');
            const menuToggle = document.getElementById('menuToggle');
            
            if (!sidebar.contains(event.target) && 
                !menuToggle.contains(event.target) && 
                sidebar.classList.contains('active')) {
                this.toggleSidebar();
            }
        });
        
        // 键盘快捷键
        document.addEventListener('keydown', (event) => {
            // Ctrl+S for new sale
            if ((event.ctrlKey || event.metaKey) && event.key === 's') {
                event.preventDefault();
                if (authManager && authManager.userRole === 'sales') {
                    authManager.showNewSaleModal();
                }
            }
            // Ctrl+I for inventory
            if ((event.ctrlKey || event.metaKey) && event.key === 'i') {
                event.preventDefault();
                if (authManager && (authManager.userRole === 'admin' || authManager.userRole === 'manager')) {
                    InventoryModule.loadInventoryModule();
                }
            }
        });
    }

    async handleLogin() {
        const email = document.getElementById('loginEmail').value.trim();
        const password = document.getElementById('loginPassword').value;
        
        if (!email || !password) {
            this.showAuthMessage('Please enter email and password', 'error');
            return;
        }

        const loginBtn = document.getElementById('loginBtn');
        const originalText = loginBtn.innerHTML;
        
        // 显示加载状态
        loginBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> Logging in...';
        loginBtn.disabled = true;
        
        try {
            const result = await authManager.login(email, password);
            
            if (result.success) {
                this.showAuthMessage('Login successful!', 'success');
                toastr.success('Welcome back!');
            } else {
                this.showAuthMessage(result.error, 'error');
                toastr.error(result.error);
            }
        } catch (error) {
            this.showAuthMessage('Login failed. Please try again.', 'error');
            toastr.error('Login failed');
        } finally {
            // 恢复按钮状态
            loginBtn.innerHTML = originalText;
            loginBtn.disabled = false;
        }
    }

    async handleLogout() {
        try {
            const result = await authManager.logout();
            if (result.success) {
                // 登出成功已经在 authManager.logout() 中显示toast
                // 这里不需要额外操作
            }
        } catch (error) {
            console.error('Logout error:', error);
            toastr.error('Logout failed');
        }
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
        
        // 5秒后隐藏消息
        setTimeout(() => {
            authMessage.classList.add('hidden');
        }, 5000);
    }

    toggleSidebar() {
        document.getElementById('sidebar').classList.toggle('active');
    }

    closeModal() {
        document.getElementById('actionModal').classList.remove('active');
    }

    handleFloatingAction() {
        // 根据用户角色显示相应的操作
        if (!authManager || !authManager.userRole) {
            toastr.error('Please login first');
            return;
        }
        
        const role = authManager.userRole;
        
        switch(role) {
            case 'sales':
                authManager.showNewSaleModal();
                break;
            case 'manager':
                InventoryModule.showAddStockModal();
                break;
            case 'admin':
                authManager.showAddUserModal();
                break;
            default:
                authManager.showNewSaleModal();
        }
    }

    initNetworkDetection() {
        const updateNetworkStatus = () => {
            if (offlineSyncManager) {
                offlineSyncManager.updateNetworkStatus();
            }
            
            // 显示网络状态变化通知
            if (navigator.onLine) {
                toastr.info('You are back online');
                // 自动同步离线数据
                if (offlineSyncManager && offlineSyncManager.getQueueLength() > 0) {
                    setTimeout(() => offlineSyncManager.syncOfflineData(), 1000);
                }
            } else {
                toastr.warning('You are offline. Changes will be saved locally.');
            }
        };

        window.addEventListener('online', updateNetworkStatus);
        window.addEventListener('offline', updateNetworkStatus);
        
        // 初始状态
        updateNetworkStatus();
    }

    initServiceWorker() {
        if ('serviceWorker' in navigator) {
            window.addEventListener('load', () => {
                navigator.serviceWorker.register('/service-worker.js')
                    .then(registration => {
                        console.log('ServiceWorker registered:', registration.scope);
                        
                        // 检查更新
                        registration.addEventListener('updatefound', () => {
                            const newWorker = registration.installing;
                            newWorker.addEventListener('statechange', () => {
                                if (newWorker.state === 'installed' && navigator.serviceWorker.controller) {
                                    toastr.info('New version available! Refresh to update.');
                                    
                                    // 提供刷新按钮
                                    const refreshToast = toastr.info('New version available!', {
                                        closeButton: true,
                                        timeOut: 0,
                                        extendedTimeOut: 0,
                                        tapToDismiss: false,
                                        onclick: () => window.location.reload()
                                    });
                                    
                                    // 添加刷新按钮
                                    $(refreshToast).find('.toast-message').html(
                                        'New version available! <button class="btn btn-sm btn-primary" style="margin-left: 10px;">Refresh Now</button>'
                                    ).find('button').click(() => window.location.reload());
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
            // 请求通知权限
            if (Notification.permission === 'default') {
                // 可以在用户执行某些操作时请求权限
                // 例如：document.getElementById('enableNotifications').addEventListener('click', ...)
            }
        }
    }
}

// DOM加载完成后初始化应用
document.addEventListener('DOMContentLoaded', () => {
    window.app = new EggBusinessApp();
    
    // 检查认证状态
    firebase.auth().onAuthStateChanged((user) => {
        if (!user) {
            // 显示认证界面
            document.getElementById('authContainer').style.display = 'flex';
            document.getElementById('appContainer').style.display = 'none';
        }
    });
});