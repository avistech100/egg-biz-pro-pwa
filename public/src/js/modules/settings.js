class SettingsModule {
    static async loadSettingsModule() {
        const mainContent = document.getElementById('mainContent');
        
        mainContent.innerHTML = `
            <h2 class="page-title">Settings</h2>
            
            <div style="display: grid; grid-template-columns: 250px 1fr; gap: 30px;">
                <!-- Settings Sidebar -->
                <div style="background: white; border-radius: 10px; padding: 20px; box-shadow: 0 2px 10px rgba(0,0,0,0.05);">
                    <ul style="list-style: none; padding: 0; margin: 0;">
                        <li style="margin-bottom: 10px;">
                            <button class="btn" onclick="SettingsModule.showSection('general')" 
                                    style="width: 100%; text-align: left; padding: 12px; border-radius: 8px; background: #FFF9C4;">
                                <i class="fas fa-cog"></i> General Settings
                            </button>
                        </li>
                        <li style="margin-bottom: 10px;">
                            <button class="btn" onclick="SettingsModule.showSection('users')" 
                                    style="width: 100%; text-align: left; padding: 12px; border-radius: 8px;">
                                <i class="fas fa-users-cog"></i> User Management
                            </button>
                        </li>
                        <li style="margin-bottom: 10px;">
                            <button class="btn" onclick="SettingsModule.showSection('pricing')" 
                                    style="width: 100%; text-align: left; padding: 12px; border-radius: 8px;">
                                <i class="fas fa-tag"></i> Pricing
                            </button>
                        </li>
                        <li style="margin-bottom: 10px;">
                            <button class="btn" onclick="SettingsModule.showSection('notifications')" 
                                    style="width: 100%; text-align: left; padding: 12px; border-radius: 8px;">
                                <i class="fas fa-bell"></i> Notifications
                            </button>
                        </li>
                        <li style="margin-bottom: 10px;">
                            <button class="btn" onclick="SettingsModule.showSection('backup')" 
                                    style="width: 100%; text-align: left; padding: 12px; border-radius: 8px;">
                                <i class="fas fa-database"></i> Backup & Restore
                            </button>
                        </li>
                        <li style="margin-bottom: 10px;">
                            <button class="btn" onclick="SettingsModule.showSection('branches')" 
                                    style="width: 100%; text-align: left; padding: 12px; border-radius: 8px;">
                                <i class="fas fa-store"></i> Branch Management
                            </button>
                        </li>
                        <li style="margin-bottom: 10px;">
                            <button class="btn" onclick="SettingsModule.showSection('security')" 
                                    style="width: 100%; text-align: left; padding: 12px; border-radius: 8px;">
                                <i class="fas fa-shield-alt"></i> Security
                            </button>
                        </li>
                    </ul>
                </div>
                
                <!-- Settings Content Area -->
                <div id="settingsContent">
                    <!-- Content will be loaded here based on selection -->
                    <div style="text-align: center; padding: 50px; color: #666;">
                        <i class="fas fa-cog" style="font-size: 48px; margin-bottom: 20px; color: #FFD700;"></i>
                        <h3>Settings Dashboard</h3>
                        <p>Select a category from the sidebar to configure settings</p>
                    </div>
                </div>
            </div>
        `;
    }

    static async showSection(section) {
        const settingsContent = document.getElementById('settingsContent');
        
        // Update active button
        document.querySelectorAll('#settingsContent ~ div ul li button').forEach(btn => {
            btn.style.background = '';
        });
        event.target.style.background = '#FFF9C4';
        
        switch(section) {
            case 'general':
                await this.showGeneralSettings();
                break;
            case 'users':
                await this.showUserManagement();
                break;
            case 'pricing':
                await this.showPricingSettings();
                break;
            case 'notifications':
                await this.showNotificationSettings();
                break;
            case 'backup':
                await this.showBackupSettings();
                break;
            case 'branches':
                await this.showBranchManagement();
                break;
            case 'security':
                await this.showSecuritySettings();
                break;
        }
    }

    static async showGeneralSettings() {
        const settingsContent = document.getElementById('settingsContent');
        
        // Get current settings
        let settings = {};
        try {
            const settingsDoc = await db.collection('settings').doc('general').get();
            if (settingsDoc.exists) {
                settings = settingsDoc.data();
            }
        } catch (error) {
            console.error('Error loading settings:', error);
        }
        
        settingsContent.innerHTML = `
            <div style="background: white; border-radius: 10px; padding: 30px; box-shadow: 0 2px 10px rgba(0,0,0,0.05);">
                <h3 style="margin-bottom: 20px; color: #333;">
                    <i class="fas fa-cog"></i> General Settings
                </h3>
                
                <form id="generalSettingsForm">
                    <div class="form-group">
                        <label>Business Name</label>
                        <input type="text" id="businessName" class="form-control" 
                               value="${settings.businessName || 'Egg Business Pro'}" 
                               placeholder="Enter your business name">
                    </div>
                    
                    <div class="form-group">
                        <label>Business Logo URL</label>
                        <input type="text" id="businessLogo" class="form-control" 
                               value="${settings.logoUrl || ''}" 
                               placeholder="Enter logo URL">
                        <small>Enter the URL of your business logo</small>
                    </div>
                    
                    <div class="form-group">
                        <label>Default Branch</label>
                        <select id="defaultBranch" class="form-control">
                            <option value="main" ${settings.defaultBranch === 'main' ? 'selected' : ''}>Main Branch</option>
                            <option value="branch1" ${settings.defaultBranch === 'branch1' ? 'selected' : ''}>Branch 1</option>
                            <option value="branch2" ${settings.defaultBranch === 'branch2' ? 'selected' : ''}>Branch 2</option>
                        </select>
                    </div>
                    
                    <div class="form-group">
                        <label>Default Currency</label>
                        <select id="defaultCurrency" class="form-control">
                            <option value="INR" ${settings.currency === 'INR' ? 'selected' : ''}>Indian Rupee (₹)</option>
                            <option value="USD" ${settings.currency === 'USD' ? 'selected' : ''}>US Dollar ($)</option>
                            <option value="EUR" ${settings.currency === 'EUR' ? 'selected' : ''}>Euro (€)</option>
                            <option value="GBP" ${settings.currency === 'GBP' ? 'selected' : ''}>British Pound (£)</option>
                        </select>
                    </div>
                    
                    <div class="form-group">
                        <label>Date Format</label>
                        <select id="dateFormat" class="form-control">
                            <option value="dd/mm/yyyy" ${settings.dateFormat === 'dd/mm/yyyy' ? 'selected' : ''}>DD/MM/YYYY</option>
                            <option value="mm/dd/yyyy" ${settings.dateFormat === 'mm/dd/yyyy' ? 'selected' : ''}>MM/DD/YYYY</option>
                            <option value="yyyy-mm-dd" ${settings.dateFormat === 'yyyy-mm-dd' ? 'selected' : ''}>YYYY-MM-DD</option>
                        </select>
                    </div>
                    
                    <div class="form-group">
                        <label>Time Format</label>
                        <select id="timeFormat" class="form-control">
                            <option value="12h" ${settings.timeFormat === '12h' ? 'selected' : ''}>12-hour</option>
                            <option value="24h" ${settings.timeFormat === '24h' ? 'selected' : ''}>24-hour</option>
                        </select>
                    </div>
                    
                    <div class="form-group">
                        <label>Default Pieces per Crate</label>
                        <input type="number" id="piecesPerCrate" class="form-control" 
                               value="${settings.piecesPerCrate || 30}" min="1">
                    </div>
                    
                    <div class="form-group">
                        <label>Low Stock Threshold</label>
                        <input type="number" id="lowStockThreshold" class="form-control" 
                               value="${settings.lowStockThreshold || 10}" min="1">
                        <small>Number of crates below which low stock alerts are triggered</small>
                    </div>
                    
                    <div class="form-group">
                        <label>Theme Color</label>
                        <input type="color" id="themeColor" class="form-control" 
                               value="${settings.themeColor || '#FFD700'}" style="height: 45px;">
                    </div>
                    
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="enableDarkMode" ${settings.enableDarkMode ? 'checked' : ''}>
                            Enable Dark Mode
                        </label>
                    </div>
                    
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="autoBackup" ${settings.autoBackup ? 'checked' : ''}>
                            Enable Automatic Daily Backup
                        </label>
                    </div>
                    
                    <div style="margin-top: 30px; text-align: right;">
                        <button type="button" class="btn" onclick="SettingsModule.resetGeneralSettings()">
                            Reset to Defaults
                        </button>
                        <button type="button" class="btn btn-primary" onclick="SettingsModule.saveGeneralSettings()">
                            <i class="fas fa-save"></i> Save Settings
                        </button>
                    </div>
                </form>
            </div>
        `;
    }

    static async saveGeneralSettings() {
        const settings = {
            businessName: document.getElementById('businessName').value,
            logoUrl: document.getElementById('businessLogo').value,
            defaultBranch: document.getElementById('defaultBranch').value,
            currency: document.getElementById('defaultCurrency').value,
            dateFormat: document.getElementById('dateFormat').value,
            timeFormat: document.getElementById('timeFormat').value,
            piecesPerCrate: parseInt(document.getElementById('piecesPerCrate').value),
            lowStockThreshold: parseInt(document.getElementById('lowStockThreshold').value),
            themeColor: document.getElementById('themeColor').value,
            enableDarkMode: document.getElementById('enableDarkMode').checked,
            autoBackup: document.getElementById('autoBackup').checked,
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedBy: authManager.currentUser.uid,
            updatedByName: authManager.userData.name
        };
        
        try {
            await db.collection('settings').doc('general').set(settings, { merge: true });
            
            // Apply theme color
            document.documentElement.style.setProperty('--primary-yellow', settings.themeColor);
            
            toastr.success('General settings saved successfully!');
            
        } catch (error) {
            console.error('Error saving settings:', error);
            toastr.error('Failed to save settings');
        }
    }

    static async resetGeneralSettings() {
        if (confirm('Are you sure you want to reset all general settings to default values?')) {
            const defaultSettings = {
                businessName: 'Egg Business Pro',
                logoUrl: '',
                defaultBranch: 'main',
                currency: 'INR',
                dateFormat: 'dd/mm/yyyy',
                timeFormat: '12h',
                piecesPerCrate: 30,
                lowStockThreshold: 10,
                themeColor: '#FFD700',
                enableDarkMode: false,
                autoBackup: false,
                updatedAt: firebase.firestore.FieldValue.serverTimestamp()
            };
            
            try {
                await db.collection('settings').doc('general').set(defaultSettings);
                await this.showGeneralSettings();
                toastr.success('Settings reset to defaults!');
            } catch (error) {
                console.error('Error resetting settings:', error);
                toastr.error('Failed to reset settings');
            }
        }
    }

    static async showUserManagement() {
        const settingsContent = document.getElementById('settingsContent');
        
        settingsContent.innerHTML = `
            <div style="background: white; border-radius: 10px; padding: 30px; box-shadow: 0 2px 10px rgba(0,0,0,0.05);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <h3 style="color: #333;">
                        <i class="fas fa-users-cog"></i> User Management
                    </h3>
                    <button class="btn btn-primary" onclick="SettingsModule.showAddUserModal()">
                        <i class="fas fa-user-plus"></i> Add New User
                    </button>
                </div>
                
                <div style="margin-bottom: 20px;">
                    <div class="form-group" style="max-width: 300px;">
                        <input type="text" id="searchUsers" class="form-control" 
                               placeholder="Search users..." onkeyup="SettingsModule.searchUsers()">
                    </div>
                </div>
                
                <div id="usersTableContainer">
                    <div id="usersTable"></div>
                </div>
            </div>
        `;
        
        await this.loadUsersTable();
    }

    static async loadUsersTable(searchTerm = '') {
        const usersTable = document.getElementById('usersTable');
        
        try {
            let query = db.collection('users');
            
            // If not admin, only show users from same branch
            if (authManager.userRole !== 'admin') {
                query = query.where('branch', '==', authManager.userData.branch || 'main');
            }
            
            const snapshot = await query.orderBy('createdAt', 'desc').get();
            
            if (snapshot.empty) {
                usersTable.innerHTML = '<p>No users found.</p>';
                return;
            }
            
            let users = [];
            snapshot.forEach(doc => {
                const user = { id: doc.id, ...doc.data() };
                // Filter by search term if provided
                if (!searchTerm || 
                    user.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
                    user.email.toLowerCase().includes(searchTerm.toLowerCase())) {
                    users.push(user);
                }
            });
            
            let tableHTML = `
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Name</th>
                            <th>Email</th>
                            <th>Role</th>
                            <th>Branch</th>
                            <th>Status</th>
                            <th>Last Login</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            
            users.forEach(user => {
                const lastLogin = user.lastLogin ? 
                    new Date(user.lastLogin.toDate()).toLocaleDateString() : 'Never';
                
                tableHTML += `
                    <tr>
                        <td>${user.name}</td>
                        <td>${user.email}</td>
                        <td>
                            <span style="padding: 4px 8px; border-radius: 12px; font-size: 12px;
                                  background-color: ${this.getRoleColor(user.role)}20; 
                                  color: ${this.getRoleColor(user.role)};">
                                ${user.role.toUpperCase()}
                            </span>
                        </td>
                        <td>${user.branch || 'Main'}</td>
                        <td>
                            <span style="padding: 4px 8px; border-radius: 12px; font-size: 12px;
                                  background-color: ${user.active ? '#E8F5E9' : '#FFEBEE'}; 
                                  color: ${user.active ? '#2E7D32' : '#C62828'}">
                                ${user.active ? 'Active' : 'Inactive'}
                            </span>
                        </td>
                        <td>${lastLogin}</td>
                        <td>
                            <button class="btn" onclick="SettingsModule.editUser('${user.id}')" 
                                    style="padding: 5px 10px;" title="Edit">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn" onclick="SettingsModule.resetUserPassword('${user.id}')" 
                                    style="padding: 5px 10px; color: #2196F3;" title="Reset Password">
                                <i class="fas fa-key"></i>
                            </button>
                            ${user.id !== authManager.currentUser.uid ? `
                                <button class="btn" onclick="SettingsModule.toggleUserStatus('${user.id}', ${user.active})" 
                                        style="padding: 5px 10px; color: ${user.active ? '#F44336' : '#4CAF50'};" 
                                        title="${user.active ? 'Deactivate' : 'Activate'}">
                                    <i class="fas ${user.active ? 'fa-user-slash' : 'fa-user-check'}"></i>
                                </button>
                                <button class="btn" onclick="SettingsModule.deleteUser('${user.id}')" 
                                        style="padding: 5px 10px; color: #F44336;" title="Delete">
                                    <i class="fas fa-trash"></i>
                                </button>
                            ` : ''}
                        </td>
                    </tr>
                `;
            });
            
            tableHTML += '</tbody></table>';
            usersTable.innerHTML = tableHTML;
            
        } catch (error) {
            console.error('Error loading users:', error);
            usersTable.innerHTML = '<p>Error loading users. Please try again.</p>';
        }
    }

    static getRoleColor(role) {
        const colors = {
            admin: '#9C27B0',
            manager: '#2196F3',
            sales: '#4CAF50'
        };
        return colors[role] || '#666';
    }

    static showAddUserModal() {
        const modal = document.getElementById('actionModal');
        const modalBody = document.getElementById('modalBody');
        const modalTitle = document.getElementById('modalTitle');
        
        modalTitle.textContent = 'Add New User';
        modalBody.innerHTML = `
            <div class="form-group">
                <label>Full Name *</label>
                <input type="text" id="newUserName" class="form-control" placeholder="Enter full name" required>
            </div>
            <div class="form-group">
                <label>Email Address *</label>
                <input type="email" id="newUserEmail" class="form-control" placeholder="Enter email address" required>
            </div>
            <div class="form-group">
                <label>Role *</label>
                <select id="newUserRole" class="form-control">
                    <option value="sales">Sales Personnel</option>
                    <option value="manager">Manager</option>
                    <option value="admin">Administrator</option>
                </select>
            </div>
            <div class="form-group">
                <label>Branch *</label>
                <select id="newUserBranch" class="form-control">
                    <option value="main">Main Branch</option>
                    <option value="branch1">Branch 1</option>
                    <option value="branch2">Branch 2</option>
                </select>
            </div>
            <div class="form-group">
                <label>Phone Number</label>
                <input type="tel" id="newUserPhone" class="form-control" placeholder="Enter phone number">
            </div>
            <div class="form-group">
                <label>Initial Password *</label>
                <input type="password" id="newUserPassword" class="form-control" 
                       placeholder="Enter initial password" required>
                <small>User will be asked to change password on first login</small>
            </div>
            <div class="form-group">
                <label>Send Welcome Email</label>
                <input type="checkbox" id="sendWelcomeEmail" checked>
            </div>
        `;
        
        modal.classList.add('active');
        
        document.getElementById('confirmBtn').onclick = async () => {
            await this.addNewUser();
            modal.classList.remove('active');
        };
    }

    static async addNewUser() {
        const userData = {
            name: document.getElementById('newUserName').value.trim(),
            email: document.getElementById('newUserEmail').value.trim(),
            role: document.getElementById('newUserRole').value,
            branch: document.getElementById('newUserBranch').value,
            phone: document.getElementById('newUserPhone').value.trim() || null,
            active: true,
            createdAt: firebase.firestore.FieldValue.serverTimestamp(),
            createdBy: authManager.currentUser.uid,
            createdByName: authManager.userData.name
        };
        
        const password = document.getElementById('newUserPassword').value;
        const sendWelcomeEmail = document.getElementById('sendWelcomeEmail').checked;
        
        if (!userData.name || !userData.email || !password) {
            toastr.error('Please fill all required fields');
            return;
        }
        
        try {
            // Check if user already exists
            const existingUser = await db.collection('users')
                .where('email', '==', userData.email)
                .get();
            
            if (!existingUser.empty) {
                toastr.error('User with this email already exists');
                return;
            }
            
            // Create user in Firebase Auth
            const userCredential = await firebase.auth().createUserWithEmailAndPassword(userData.email, password);
            const user = userCredential.user;
            
            // Create user document
            await db.collection('users').doc(user.uid).set(userData);
            
            // Send password reset email for first login
            if (sendWelcomeEmail) {
                await firebase.auth().sendPasswordResetEmail(userData.email);
            }
            
            toastr.success('User created successfully!');
            this.loadUsersTable();
            
        } catch (error) {
            console.error('Error creating user:', error);
            toastr.error('Failed to create user: ' + error.message);
        }
    }

    static async editUser(userId) {
        try {
            const userDoc = await db.collection('users').doc(userId).get();
            if (!userDoc.exists) {
                toastr.error('User not found');
                return;
            }
            
            const user = userDoc.data();
            const modal = document.getElementById('actionModal');
            const modalBody = document.getElementById('modalBody');
            const modalTitle = document.getElementById('modalTitle');
            
            modalTitle.textContent = 'Edit User';
            modalBody.innerHTML = `
                <div class="form-group">
                    <label>Full Name *</label>
                    <input type="text" id="editUserName" class="form-control" 
                           value="${user.name || ''}" required>
                </div>
                <div class="form-group">
                    <label>Email Address *</label>
                    <input type="email" id="editUserEmail" class="form-control" 
                           value="${user.email || ''}" required>
                </div>
                <div class="form-group">
                    <label>Role *</label>
                    <select id="editUserRole" class="form-control">
                        <option value="sales" ${user.role === 'sales' ? 'selected' : ''}>Sales Personnel</option>
                        <option value="manager" ${user.role === 'manager' ? 'selected' : ''}>Manager</option>
                        <option value="admin" ${user.role === 'admin' ? 'selected' : ''}>Administrator</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Branch *</label>
                    <select id="editUserBranch" class="form-control">
                        <option value="main" ${user.branch === 'main' ? 'selected' : ''}>Main Branch</option>
                        <option value="branch1" ${user.branch === 'branch1' ? 'selected' : ''}>Branch 1</option>
                        <option value="branch2" ${user.branch === 'branch2' ? 'selected' : ''}>Branch 2</option>
                    </select>
                </div>
                <div class="form-group">
                    <label>Phone Number</label>
                    <input type="tel" id="editUserPhone" class="form-control" 
                           value="${user.phone || ''}" placeholder="Enter phone number">
                </div>
                <div class="form-group">
                    <label>Status</label>
                    <select id="editUserStatus" class="form-control">
                        <option value="active" ${user.active ? 'selected' : ''}>Active</option>
                        <option value="inactive" ${!user.active ? 'selected' : ''}>Inactive</option>
                    </select>
                </div>
            `;
            
            modal.classList.add('active');
            
            document.getElementById('confirmBtn').onclick = async () => {
                await this.updateUser(userId);
                modal.classList.remove('active');
            };
            
        } catch (error) {
            console.error('Error loading user for editing:', error);
            toastr.error('Failed to load user details');
        }
    }

    static async updateUser(userId) {
        const updates = {
            name: document.getElementById('editUserName').value.trim(),
            email: document.getElementById('editUserEmail').value.trim(),
            role: document.getElementById('editUserRole').value,
            branch: document.getElementById('editUserBranch').value,
            phone: document.getElementById('editUserPhone').value.trim() || null,
            active: document.getElementById('editUserStatus').value === 'active',
            updatedAt: firebase.firestore.FieldValue.serverTimestamp(),
            updatedBy: authManager.currentUser.uid,
            updatedByName: authManager.userData.name
        };
        
        try {
            await db.collection('users').doc(userId).update(updates);
            toastr.success('User updated successfully!');
            this.loadUsersTable();
            
        } catch (error) {
            console.error('Error updating user:', error);
            toastr.error('Failed to update user');
        }
    }

    static async resetUserPassword(userId) {
        try {
            const userDoc = await db.collection('users').doc(userId).get();
            if (!userDoc.exists) {
                toastr.error('User not found');
                return;
            }
            
            const user = userDoc.data();
            
            if (confirm(`Send password reset email to ${user.email}?`)) {
                await firebase.auth().sendPasswordResetEmail(user.email);
                toastr.success('Password reset email sent!');
            }
            
        } catch (error) {
            console.error('Error resetting password:', error);
            toastr.error('Failed to send reset email');
        }
    }

    static async toggleUserStatus(userId, isActive) {
        const action = isActive ? 'deactivate' : 'activate';
        
        if (confirm(`Are you sure you want to ${action} this user?`)) {
            try {
                await db.collection('users').doc(userId).update({
                    active: !isActive,
                    updatedAt: firebase.firestore.FieldValue.serverTimestamp()
                });
                
                toastr.success(`User ${action}d successfully!`);
                this.loadUsersTable();
                
            } catch (error) {
                console.error('Error toggling user status:', error);
                toastr.error(`Failed to ${action} user`);
            }
        }
    }

    static async deleteUser(userId) {
        if (userId === authManager.currentUser.uid) {
            toastr.error('You cannot delete your own account');
            return;
        }
        
        if (confirm('Are you sure you want to delete this user? This action cannot be undone.')) {
            try {
                // Delete user document
                await db.collection('users').doc(userId).delete();
                
                // TODO: Delete user from Firebase Auth (requires admin privileges)
                // For now, just deactivate the user
                await db.collection('users').doc(userId).update({
                    active: false,
                    deleted: true,
                    deletedAt: firebase.firestore.FieldValue.serverTimestamp(),
                    deletedBy: authManager.currentUser.uid
                });
                
                toastr.success('User deactivated successfully!');
                this.loadUsersTable();
                
            } catch (error) {
                console.error('Error deleting user:', error);
                toastr.error('Failed to delete user');
            }
        }
    }

    static searchUsers() {
        const searchTerm = document.getElementById('searchUsers').value;
        this.loadUsersTable(searchTerm);
    }

    static async showPricingSettings() {
        const settingsContent = document.getElementById('settingsContent');
        
        settingsContent.innerHTML = `
            <div style="background: white; border-radius: 10px; padding: 30px; box-shadow: 0 2px 10px rgba(0,0,0,0.05);">
                <h3 style="margin-bottom: 20px; color: #333;">
                    <i class="fas fa-tag"></i> Pricing Settings
                </h3>
                
                <div style="margin-bottom: 30px;">
                    <h4>Default Prices</h4>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); gap: 20px; margin-top: 15px;">
                        <div class="form-group">
                            <label>Standard Grade A (per crate)</label>
                            <div style="display: flex; gap: 10px;">
                                <input type="number" id="priceStandard" class="form-control" value="300" min="0" step="0.01">
                                <button class="btn btn-primary" onclick="SettingsModule.updatePrice('standard', 'priceStandard')">Update</button>
                            </div>
                        </div>
                        <div class="form-group">
                            <label>Premium Grade AA (per crate)</label>
                            <div style="display: flex; gap: 10px;">
                                <input type="number" id="pricePremium" class="form-control" value="350" min="0" step="0.01">
                                <button class="btn btn-primary" onclick="SettingsModule.updatePrice('premium', 'pricePremium')">Update</button>
                            </div>
                        </div>
                        <div class="form-group">
                            <label>Organic Free-range (per crate)</label>
                            <div style="display: flex; gap: 10px;">
                                <input type="number" id="priceOrganic" class="form-control" value="400" min="0" step="0.01">
                                <button class="btn btn-primary" onclick="SettingsModule.updatePrice('organic', 'priceOrganic')">Update</button>
                            </div>
                        </div>
                        <div class="form-group">
                            <label>Quail Eggs (per crate)</label>
                            <div style="display: flex; gap: 10px;">
                                <input type="number" id="priceQuail" class="form-control" value="500" min="0" step="0.01">
                                <button class="btn btn-primary" onclick="SettingsModule.updatePrice('quail', 'priceQuail')">Update</button>
                            </div>
                        </div>
                    </div>
                </div>
                
                <div>
                    <h4>Price History</h4>
                    <div id="priceHistoryTable"></div>
                </div>
            </div>
        `;
        
        await this.loadPriceHistory();
    }

    static async updatePrice(eggType, inputId) {
        const price = parseFloat(document.getElementById(inputId).value);
        
        if (isNaN(price) || price < 0) {
            toastr.error('Please enter a valid price');
            return;
        }
        
        try {
            // Update price in inventory
            const inventorySnapshot = await db.collection('inventory')
                .where('eggType', '==', eggType)
                .where('branch', '==', authManager.userData.branch || 'main')
                .get();
            
            if (!inventorySnapshot.empty) {
                const doc = inventorySnapshot.docs[0];
                await doc.ref.update({
                    pricePerCrate: price,
                    lastPriceUpdate: firebase.firestore.FieldValue.serverTimestamp()
                });
            }
            
            // Record price change
            await db.collection('priceHistory').add({
                eggType: eggType,
                oldPrice: 0, // We don't have old price in this simple implementation
                newPrice: price,
                changedBy: authManager.currentUser.uid,
                changedByName: authManager.userData.name,
                branch: authManager.userData.branch || 'main',
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            toastr.success(`${eggType} price updated to ₹${price}`);
            this.loadPriceHistory();
            
        } catch (error) {
            console.error('Error updating price:', error);
            toastr.error('Failed to update price');
        }
    }

    static async loadPriceHistory() {
        const tableContainer = document.getElementById('priceHistoryTable');
        
        try {
            const snapshot = await db.collection('priceHistory')
                .where('branch', '==', authManager.userData.branch || 'main')
                .orderBy('timestamp', 'desc')
                .limit(20)
                .get();
            
            if (snapshot.empty) {
                tableContainer.innerHTML = '<p>No price history available.</p>';
                return;
            }
            
            let tableHTML = `
                <table class="data-table" style="margin-top: 15px;">
                    <thead>
                        <tr>
                            <th>Date</th>
                            <th>Egg Type</th>
                            <th>New Price</th>
                            <th>Changed By</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            
            snapshot.forEach(doc => {
                const history = doc.data();
                const date = history.timestamp ? 
                    new Date(history.timestamp.toDate()).toLocaleString() : 'N/A';
                
                tableHTML += `
                    <tr>
                        <td>${date}</td>
                        <td>${history.eggType}</td>
                        <td>₹${history.newPrice.toFixed(2)}</td>
                        <td>${history.changedByName}</td>
                    </tr>
                `;
            });
            
            tableHTML += '</tbody></table>';
            tableContainer.innerHTML = tableHTML;
            
        } catch (error) {
            console.error('Error loading price history:', error);
            tableContainer.innerHTML = '<p>Error loading price history.</p>';
        }
    }

    static async showNotificationSettings() {
        const settingsContent = document.getElementById('settingsContent');
        
        // Get notification settings
        let notificationSettings = {};
        try {
            const settingsDoc = await db.collection('settings').doc('notifications').get();
            if (settingsDoc.exists) {
                notificationSettings = settingsDoc.data();
            }
        } catch (error) {
            console.error('Error loading notification settings:', error);
        }
        
        settingsContent.innerHTML = `
            <div style="background: white; border-radius: 10px; padding: 30px; box-shadow: 0 2px 10px rgba(0,0,0,0.05);">
                <h3 style="margin-bottom: 20px; color: #333;">
                    <i class="fas fa-bell"></i> Notification Settings
                </h3>
                
                <form id="notificationSettingsForm">
                    <h4 style="margin-bottom: 15px; color: #555;">Push Notifications</h4>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="enablePushNotifications" 
                                   ${notificationSettings.enablePush !== false ? 'checked' : ''}>
                            Enable Push Notifications
                        </label>
                    </div>
                    
                    <h4 style="margin-top: 30px; margin-bottom: 15px; color: #555;">Email Notifications</h4>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="enableEmailNotifications" 
                                   ${notificationSettings.enableEmail !== false ? 'checked' : ''}>
                            Enable Email Notifications
                        </label>
                    </div>
                    
                    <h4 style="margin-top: 30px; margin-bottom: 15px; color: #555;">Notification Types</h4>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="notifyLowStock" 
                                   ${notificationSettings.notifyLowStock !== false ? 'checked' : ''}>
                            Low Stock Alerts
                        </label>
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="notifyDebtDue" 
                                   ${notificationSettings.notifyDebtDue !== false ? 'checked' : ''}>
                            Debt Due Alerts
                        </label>
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="notifyNewSale" 
                                   ${notificationSettings.notifyNewSale !== false ? 'checked' : ''}>
                            New Sale Notifications
                        </label>
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="notifyNewCustomer" 
                                   ${notificationSettings.notifyNewCustomer !== false ? 'checked' : ''}>
                            New Customer Registrations
                        </label>
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="notifyDailyReport" 
                                   ${notificationSettings.notifyDailyReport !== false ? 'checked' : ''}>
                            Daily Summary Reports
                        </label>
                    </div>
                    
                    <h4 style="margin-top: 30px; margin-bottom: 15px; color: #555;">Notification Schedule</h4>
                    <div class="form-group">
                        <label>Daily Report Time</label>
                        <input type="time" id="dailyReportTime" class="form-control" 
                               value="${notificationSettings.dailyReportTime || '18:00'}">
                    </div>
                    <div class="form-group">
                        <label>Debt Reminder Days</label>
                        <input type="number" id="debtReminderDays" class="form-control" 
                               value="${notificationSettings.debtReminderDays || 3}" min="1" max="30">
                        <small>Send reminders this many days before debt is due</small>
                    </div>
                    
                    <div style="margin-top: 30px; text-align: right;">
                        <button type="button" class="btn btn-primary" onclick="SettingsModule.saveNotificationSettings()">
                            <i class="fas fa-save"></i> Save Settings
                        </button>
                    </div>
                </form>
                
                <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee;">
                    <h4>Test Notifications</h4>
                    <p style="color: #666; margin-bottom: 15px;">Test your notification settings</p>
                    <div style="display: flex; gap: 10px;">
                        <button class="btn" onclick="SettingsModule.testPushNotification()">
                            Test Push Notification
                        </button>
                        <button class="btn" onclick="SettingsModule.testEmailNotification()">
                            Test Email Notification
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    static async saveNotificationSettings() {
        const settings = {
            enablePush: document.getElementById('enablePushNotifications').checked,
            enableEmail: document.getElementById('enableEmailNotifications').checked,
            notifyLowStock: document.getElementById('notifyLowStock').checked,
            notifyDebtDue: document.getElementById('notifyDebtDue').checked,
            notifyNewSale: document.getElementById('notifyNewSale').checked,
            notifyNewCustomer: document.getElementById('notifyNewCustomer').checked,
            notifyDailyReport: document.getElementById('notifyDailyReport').checked,
            dailyReportTime: document.getElementById('dailyReportTime').value,
            debtReminderDays: parseInt(document.getElementById('debtReminderDays').value),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        try {
            await db.collection('settings').doc('notifications').set(settings, { merge: true });
            toastr.success('Notification settings saved successfully!');
        } catch (error) {
            console.error('Error saving notification settings:', error);
            toastr.error('Failed to save settings');
        }
    }

    static async testPushNotification() {
        try {
            // Request notification permission
            const permission = await Notification.requestPermission();
            
            if (permission === 'granted') {
                new Notification('Test Notification', {
                    body: 'This is a test notification from EggBiz Pro',
                    icon: '/src/images/icons/icon-72x72.png'
                });
                toastr.success('Test notification sent!');
            } else {
                toastr.error('Please enable notifications in your browser settings');
            }
        } catch (error) {
            console.error('Error testing notification:', error);
            toastr.error('Failed to send test notification');
        }
    }

    static async testEmailNotification() {
        toastr.info('Email notification test would be implemented with a backend service');
    }

    static async showBackupSettings() {
        const settingsContent = document.getElementById('settingsContent');
        
        settingsContent.innerHTML = `
            <div style="background: white; border-radius: 10px; padding: 30px; box-shadow: 0 2px 10px rgba(0,0,0,0.05);">
                <h3 style="margin-bottom: 20px; color: #333;">
                    <i class="fas fa-database"></i> Backup & Restore
                </h3>
                
                <div style="margin-bottom: 30px;">
                    <h4>Data Backup</h4>
                    <p style="color: #666; margin-bottom: 15px;">Create a backup of all your business data.</p>
                    <div style="display: flex; gap: 15px; flex-wrap: wrap;">
                        <button class="btn btn-primary" onclick="SettingsModule.createBackup()">
                            <i class="fas fa-download"></i> Create Backup Now
                        </button>
                        <button class="btn" onclick="SettingsModule.scheduleBackup()">
                            <i class="fas fa-calendar-alt"></i> Schedule Backup
                        </button>
                        <button class="btn" onclick="SettingsModule.viewBackupHistory()">
                            <i class="fas fa-history"></i> View Backup History
                        </button>
                    </div>
                </div>
                
                <div style="margin-bottom: 30px; padding: 20px; background: #FFF9C4; border-radius: 8px;">
                    <h4>Automatic Backups</h4>
                    <p style="color: #666; margin-bottom: 15px;">Configure automatic backup settings.</p>
                    <div class="form-group">
                        <label>Backup Frequency</label>
                        <select id="backupFrequency" class="form-control">
                            <option value="daily">Daily</option>
                            <option value="weekly">Weekly</option>
                            <option value="monthly">Monthly</option>
                            <option value="never">Never (Manual Only)</option>
                        </select>
                    </div>
                    <div class="form-group">
                        <label>Backup Retention (days)</label>
                        <input type="number" id="backupRetention" class="form-control" value="30" min="1" max="365">
                    </div>
                    <div style="text-align: right;">
                        <button class="btn btn-primary" onclick="SettingsModule.saveBackupSettings()">
                            Save Backup Settings
                        </button>
                    </div>
                </div>
                
                <div>
                    <h4>Data Restore</h4>
                    <p style="color: #666; margin-bottom: 15px;">Restore data from a previous backup.</p>
                    <div class="form-group">
                        <label>Select Backup File</label>
                        <input type="file" id="backupFile" class="form-control" accept=".json,.csv">
                    </div>
                    <div style="margin-top: 15px;">
                        <button class="btn" onclick="SettingsModule.restoreBackup()" style="background: #FFEBEE; color: #C62828;">
                            <i class="fas fa-upload"></i> Restore from Backup
                        </button>
                        <small style="display: block; margin-top: 10px; color: #666;">
                            Warning: Restoring will overwrite existing data. Make sure you have a current backup.
                        </small>
                    </div>
                </div>
                
                <div style="margin-top: 40px; padding: 20px; background: #E8F5E9; border-radius: 8px;">
                    <h4>Data Export</h4>
                    <p style="color: #666; margin-bottom: 15px;">Export data in various formats for external use.</p>
                    <div style="display: flex; gap: 15px; flex-wrap: wrap;">
                        <button class="btn" onclick="SettingsModule.exportData('json')">
                            <i class="fas fa-file-code"></i> Export as JSON
                        </button>
                        <button class="btn" onclick="SettingsModule.exportData('csv')">
                            <i class="fas fa-file-csv"></i> Export as CSV
                        </button>
                        <button class="btn" onclick="SettingsModule.exportData('excel')">
                            <i class="fas fa-file-excel"></i> Export as Excel
                        </button>
                        <button class="btn" onclick="SettingsModule.exportData('pdf')">
                            <i class="fas fa-file-pdf"></i> Export as PDF
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    static async createBackup() {
        try {
            toastr.info('Creating backup...');
            
            // Get all data
            const collections = ['users', 'customers', 'sales', 'inventory', 'debts', 'expenses', 'activities'];
            const backupData = {};
            
            for (const collection of collections) {
                const snapshot = await db.collection(collection)
                    .where('branch', '==', authManager.userData.branch || 'main')
                    .get();
                
                backupData[collection] = [];
                snapshot.forEach(doc => {
                    backupData[collection].push({
                        id: doc.id,
                        ...doc.data()
                    });
                });
            }
            
            // Add metadata
            backupData.metadata = {
                created: new Date().toISOString(),
                createdBy: authManager.currentUser.uid,
                createdByName: authManager.userData.name,
                branch: authManager.userData.branch || 'main',
                recordCount: Object.values(backupData).reduce((sum, arr) => sum + arr.length, 0)
            };
            
            // Create download
            const dataStr = JSON.stringify(backupData, null, 2);
            const dataBlob = new Blob([dataStr], { type: 'application/json' });
            const url = window.URL.createObjectURL(dataBlob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `eggbiz_backup_${new Date().toISOString().split('T')[0]}.json`;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            
            // Record backup
            await db.collection('backups').add({
                filename: a.download,
                size: dataStr.length,
                recordCount: backupData.metadata.recordCount,
                createdBy: authManager.currentUser.uid,
                createdByName: authManager.userData.name,
                branch: authManager.userData.branch || 'main',
                timestamp: firebase.firestore.FieldValue.serverTimestamp()
            });
            
            toastr.success('Backup created successfully!');
            
        } catch (error) {
            console.error('Error creating backup:', error);
            toastr.error('Failed to create backup');
        }
    }

    static async exportData(format) {
        try {
            toastr.info(`Exporting data as ${format.toUpperCase()}...`);
            
            // Get all data
            const collections = ['customers', 'sales', 'inventory', 'debts'];
            const exportData = {};
            
            for (const collection of collections) {
                const snapshot = await db.collection(collection)
                    .where('branch', '==', authManager.userData.branch || 'main')
                    .get();
                
                exportData[collection] = [];
                snapshot.forEach(doc => {
                    exportData[collection].push(doc.data());
                });
            }
            
            let dataStr, filename, mimeType;
            
            switch(format) {
                case 'json':
                    dataStr = JSON.stringify(exportData, null, 2);
                    filename = `export_${new Date().toISOString().split('T')[0]}.json`;
                    mimeType = 'application/json';
                    break;
                    
                case 'csv':
                    // Convert to CSV
                    let csv = '';
                    for (const [collection, data] of Object.entries(exportData)) {
                        csv += `${collection.toUpperCase()}\n`;
                        if (data.length > 0) {
                            const headers = Object.keys(data[0]);
                            csv += headers.join(',') + '\n';
                            data.forEach(item => {
                                const row = headers.map(header => 
                                    `"${(item[header] || '').toString().replace(/"/g, '""')}"`
                                );
                                csv += row.join(',') + '\n';
                            });
                        }
                        csv += '\n';
                    }
                    dataStr = csv;
                    filename = `export_${new Date().toISOString().split('T')[0]}.csv`;
                    mimeType = 'text/csv';
                    break;
                    
                case 'excel':
                    // For Excel, we'll create CSV (real Excel would need a library)
                    toastr.info('Excel export uses CSV format');
                    return this.exportData('csv');
                    
                case 'pdf':
                    toastr.info('PDF export would require a PDF generation library');
                    return;
            }
            
            // Create download
            const dataBlob = new Blob([dataStr], { type: mimeType });
            const url = window.URL.createObjectURL(dataBlob);
            const a = document.createElement('a');
            a.href = url;
            a.download = filename;
            document.body.appendChild(a);
            a.click();
            document.body.removeChild(a);
            window.URL.revokeObjectURL(url);
            
            toastr.success(`Data exported as ${format.toUpperCase()} successfully!`);
            
        } catch (error) {
            console.error('Error exporting data:', error);
            toastr.error('Failed to export data');
        }
    }

    static async showBranchManagement() {
        const settingsContent = document.getElementById('settingsContent');
        
        settingsContent.innerHTML = `
            <div style="background: white; border-radius: 10px; padding: 30px; box-shadow: 0 2px 10px rgba(0,0,0,0.05);">
                <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 20px;">
                    <h3 style="color: #333;">
                        <i class="fas fa-store"></i> Branch Management
                    </h3>
                    <button class="btn btn-primary" onclick="SettingsModule.showAddBranchModal()">
                        <i class="fas fa-plus"></i> Add New Branch
                    </button>
                </div>
                
                <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(300px, 1fr)); gap: 20px; margin-bottom: 30px;">
                    <div class="stat-card" style="border-top-color: #4CAF50">
                        <h3>Total Branches</h3>
                        <div class="value" id="totalBranches">0</div>
                        <i class="fas fa-store" style="color: #4CAF50; margin-top: 10px; font-size: 24px;"></i>
                    </div>
                    <div class="stat-card" style="border-top-color: #2196F3">
                        <h3>Active Branches</h3>
                        <div class="value" id="activeBranches">0</div>
                        <i class="fas fa-store-alt" style="color: #2196F3; margin-top: 10px; font-size: 24px;"></i>
                    </div>
                    <div class="stat-card" style="border-top-color: #FF9800">
                        <h3>Total Staff</h3>
                        <div class="value" id="totalStaff">0</div>
                        <i class="fas fa-users" style="color: #FF9800; margin-top: 10px; font-size: 24px;"></i>
                    </div>
                </div>
                
                <div id="branchesTable"></div>
            </div>
        `;
        
        await this.loadBranches();
    }

    static async loadBranches() {
        try {
            const branchesSnapshot = await db.collection('branches').get();
            const usersSnapshot = await db.collection('users').get();
            
            let totalBranches = 0;
            let activeBranches = 0;
            const branchUsers = {};
            
            // Count users per branch
            usersSnapshot.forEach(doc => {
                const user = doc.data();
                const branch = user.branch || 'main';
                branchUsers[branch] = (branchUsers[branch] || 0) + 1;
            });
            
            // Update stats
            document.getElementById('totalBranches').textContent = branchesSnapshot.size;
            document.getElementById('totalStaff').textContent = usersSnapshot.size;
            
            let tableHTML = `
                <table class="data-table">
                    <thead>
                        <tr>
                            <th>Branch Name</th>
                            <th>Code</th>
                            <th>Address</th>
                            <th>Contact</th>
                            <th>Staff</th>
                            <th>Status</th>
                            <th>Actions</th>
                        </tr>
                    </thead>
                    <tbody>
            `;
            
            branchesSnapshot.forEach(doc => {
                const branch = { id: doc.id, ...doc.data() };
                totalBranches++;
                if (branch.active !== false) activeBranches++;
                
                const staffCount = branchUsers[branch.code] || 0;
                
                tableHTML += `
                    <tr>
                        <td>${branch.name}</td>
                        <td>${branch.code}</td>
                        <td>${branch.address || 'N/A'}</td>
                        <td>${branch.phone || 'N/A'}</td>
                        <td>${staffCount}</td>
                        <td>
                            <span style="padding: 4px 8px; border-radius: 12px; font-size: 12px;
                                  background-color: ${branch.active !== false ? '#E8F5E9' : '#FFEBEE'}; 
                                  color: ${branch.active !== false ? '#2E7D32' : '#C62828'}">
                                ${branch.active !== false ? 'Active' : 'Inactive'}
                            </span>
                        </td>
                        <td>
                            <button class="btn" onclick="SettingsModule.editBranch('${doc.id}')" 
                                    style="padding: 5px 10px;" title="Edit">
                                <i class="fas fa-edit"></i>
                            </button>
                            <button class="btn" onclick="SettingsModule.viewBranchDetails('${doc.id}')" 
                                    style="padding: 5px 10px; color: #2196F3;" title="View Details">
                                <i class="fas fa-eye"></i>
                            </button>
                        </td>
                    </tr>
                `;
            });
            
            tableHTML += '</tbody></table>';
            document.getElementById('branchesTable').innerHTML = tableHTML;
            document.getElementById('activeBranches').textContent = activeBranches;
            
        } catch (error) {
            console.error('Error loading branches:', error);
            document.getElementById('branchesTable').innerHTML = '<p>Error loading branches.</p>';
        }
    }

    static async showSecuritySettings() {
        const settingsContent = document.getElementById('settingsContent');
        
        settingsContent.innerHTML = `
            <div style="background: white; border-radius: 10px; padding: 30px; box-shadow: 0 2px 10px rgba(0,0,0,0.05);">
                <h3 style="margin-bottom: 20px; color: #333;">
                    <i class="fas fa-shield-alt"></i> Security Settings
                </h3>
                
                <div style="margin-bottom: 30px;">
                    <h4>Password Policy</h4>
                    <div class="form-group">
                        <label>Minimum Password Length</label>
                        <input type="number" id="minPasswordLength" class="form-control" value="8" min="6" max="20">
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="requireUppercase" checked>
                            Require Uppercase Letters
                        </label>
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="requireLowercase" checked>
                            Require Lowercase Letters
                        </label>
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="requireNumbers" checked>
                            Require Numbers
                        </label>
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="requireSpecialChars">
                            Require Special Characters
                        </label>
                    </div>
                </div>
                
                <div style="margin-bottom: 30px;">
                    <h4>Session Management</h4>
                    <div class="form-group">
                        <label>Session Timeout (minutes)</label>
                        <input type="number" id="sessionTimeout" class="form-control" value="30" min="5" max="480">
                        <small>After this many minutes of inactivity, user will be automatically logged out</small>
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="allowMultipleSessions" checked>
                            Allow Multiple Simultaneous Sessions
                        </label>
                    </div>
                </div>
                
                <div style="margin-bottom: 30px;">
                    <h4>Login Security</h4>
                    <div class="form-group">
                        <label>Maximum Login Attempts</label>
                        <input type="number" id="maxLoginAttempts" class="form-control" value="5" min="1" max="10">
                    </div>
                    <div class="form-group">
                        <label>Account Lockout Duration (minutes)</label>
                        <input type="number" id="lockoutDuration" class="form-control" value="15" min="1" max="1440">
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="enable2FA">
                            Enable Two-Factor Authentication (2FA)
                        </label>
                    </div>
                </div>
                
                <div style="margin-bottom: 30px;">
                    <h4>Data Security</h4>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="encryptSensitiveData" checked>
                            Encrypt Sensitive Data
                        </label>
                    </div>
                    <div class="form-group">
                        <label>
                            <input type="checkbox" id="logAllActivities" checked>
                            Log All User Activities
                        </label>
                    </div>
                    <div class="form-group">
                        <label>Data Retention Period (days)</label>
                        <input type="number" id="dataRetentionPeriod" class="form-control" value="365" min="30" max="3650">
                    </div>
                </div>
                
                <div style="text-align: right;">
                    <button class="btn btn-primary" onclick="SettingsModule.saveSecuritySettings()">
                        <i class="fas fa-save"></i> Save Security Settings
                    </button>
                </div>
                
                <div style="margin-top: 40px; padding-top: 20px; border-top: 1px solid #eee;">
                    <h4>Security Audit</h4>
                    <p style="color: #666; margin-bottom: 15px;">View security logs and audit trails.</p>
                    <div style="display: flex; gap: 10px;">
                        <button class="btn" onclick="SettingsModule.viewSecurityLogs()">
                            <i class="fas fa-clipboard-list"></i> View Security Logs
                        </button>
                        <button class="btn" onclick="SettingsModule.runSecurityAudit()">
                            <i class="fas fa-search"></i> Run Security Audit
                        </button>
                    </div>
                </div>
            </div>
        `;
    }

    static async saveSecuritySettings() {
        const settings = {
            minPasswordLength: parseInt(document.getElementById('minPasswordLength').value),
            requireUppercase: document.getElementById('requireUppercase').checked,
            requireLowercase: document.getElementById('requireLowercase').checked,
            requireNumbers: document.getElementById('requireNumbers').checked,
            requireSpecialChars: document.getElementById('requireSpecialChars').checked,
            sessionTimeout: parseInt(document.getElementById('sessionTimeout').value),
            allowMultipleSessions: document.getElementById('allowMultipleSessions').checked,
            maxLoginAttempts: parseInt(document.getElementById('maxLoginAttempts').value),
            lockoutDuration: parseInt(document.getElementById('lockoutDuration').value),
            enable2FA: document.getElementById('enable2FA').checked,
            encryptSensitiveData: document.getElementById('encryptSensitiveData').checked,
            logAllActivities: document.getElementById('logAllActivities').checked,
            dataRetentionPeriod: parseInt(document.getElementById('dataRetentionPeriod').value),
            updatedAt: firebase.firestore.FieldValue.serverTimestamp()
        };
        
        try {
            await db.collection('settings').doc('security').set(settings, { merge: true });
            toastr.success('Security settings saved successfully!');
        } catch (error) {
            console.error('Error saving security settings:', error);
            toastr.error('Failed to save security settings');
        }
    }
}