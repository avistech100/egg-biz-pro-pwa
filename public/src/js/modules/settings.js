class SettingsModule {
    static async loadSettingsModule() {
        const mainContent = document.getElementById('mainContent');
        
        mainContent.innerHTML = `
            <h2 class="page-title">Settings</h2>
            
            <div style="display: flex; gap: 15px; margin-bottom: 20px;">
                <button class="btn btn-primary" onclick="SettingsModule.loadPricingSettings()">
                    <i class="fas fa-tag"></i> Pricing
                </button>
                <button class="btn" onclick="SettingsModule.loadSystemSettings()">
                    <i class="fas fa-cog"></i> System
                </button>
            </div>
            
            <div id="settingsContainer">
                <!-- Settings content will be loaded here -->
            </div>
        `;
        
        // 默认加载定价设置
        await this.loadPricingSettings();
    }

    static async loadPricingSettings() {
        const settingsContainer = document.getElementById('settingsContainer');
        
        try {
            // 获取当前设置
            const settingsDoc = await db.collection('settings').doc('pricing').get();
            const settings = settingsDoc.exists ? settingsDoc.data() : {
                pieces_per_crate: 30,
                selling_price_per_crate: 3000,
                selling_price_per_piece: 100,
                cost_per_crate: 2500,
                currency: '₦'
            };
            
            settingsContainer.innerHTML = `
                <div style="background: white; border-radius: 10px; padding: 20px;">
                    <h3 style="margin-bottom: 20px;">Pricing Settings</h3>
                    
                    <form id="pricingForm">
                        <div class="form-group">
                            <label>Pieces per Crate *</label>
                            <input type="number" id="piecesPerCrate" class="form-control" 
                                   value="${settings.pieces_per_crate}" min="1" required>
                            <small>Number of pieces in one crate (default: 30)</small>
                        </div>
                        
                        <div class="form-group">
                            <label>Selling Price per Crate (₦) *</label>
                            <input type="number" id="sellingPricePerCrate" class="form-control" 
                                   value="${settings.selling_price_per_crate}" min="1" step="0.01" required>
                            <small>Price for selling one crate</small>
                        </div>
                        
                        <div class="form-group">
                            <label>Selling Price per Piece (₦) *</label>
                            <input type="number" id="sellingPricePerPiece" class="form-control" 
                                   value="${settings.selling_price_per_piece}" min="0.01" step="0.01" required>
                            <small>Price for selling one piece</small>
                        </div>
                        
                        <div class="form-group">
                            <label>Default Cost per Crate (₦) *</label>
                            <input type="number" id="costPerCrate" class="form-control" 
                                   value="${settings.cost_per_crate}" min="1" step="0.01" required>
                            <small>Default purchase cost for one crate</small>
                        </div>
                        
                        <div class="form-group">
                            <label>Currency Symbol</label>
                            <input type="text" id="currency" class="form-control" 
                                   value="${settings.currency || '₦'}" maxlength="3">
                            <small>Currency symbol for display (₦, $, €, etc.)</small>
                        </div>
                        
                        <div style="margin-top: 30px;">
                            <button type="button" class="btn btn-primary" onclick="SettingsModule.updatePricingSettings()">
                                <i class="fas fa-save"></i> Save Changes
                            </button>
                            <button type="button" class="btn" onclick="SettingsModule.calculatePiecePrice()" style="margin-left: 10px;">
                                <i class="fas fa-calculator"></i> Calculate Piece Price
                            </button>
                        </div>
                    </form>
                    
                    <div style="margin-top: 30px; padding: 15px; background: #FFF9C4; border-radius: 8px;">
                        <h5><i class="fas fa-info-circle"></i> Important Notes</h5>
                        <ul style="margin: 10px 0 0 0; padding-left: 20px;">
                            <li>Changing prices will affect future sales only</li>
                            <li>Existing sales will keep their original prices</li>
                            <li>Piece price is automatically calculated from crate price</li>
                            <li>Only Admin and Manager can change these settings</li>
                        </ul>
                    </div>
                </div>
            `;
            
        } catch (error) {
            console.error('Error loading pricing settings:', error);
            settingsContainer.innerHTML = '<p>Error loading settings</p>';
        }
    }

    static calculatePiecePrice() {
        const piecesPerCrate = parseInt(document.getElementById('piecesPerCrate').value) || 30;
        const sellingPricePerCrate = parseFloat(document.getElementById('sellingPricePerCrate').value) || 3000;
        
        const sellingPricePerPiece = sellingPricePerCrate / piecesPerCrate;
        document.getElementById('sellingPricePerPiece').value = sellingPricePerPiece.toFixed(2);
    }

    static async updatePricingSettings() {
        const piecesPerCrate = parseInt(document.getElementById('piecesPerCrate').value) || 0;
        const sellingPricePerCrate = parseFloat(document.getElementById('sellingPricePerCrate').value) || 0;
        const sellingPricePerPiece = parseFloat(document.getElementById('sellingPricePerPiece').value) || 0;
        const costPerCrate = parseFloat(document.getElementById('costPerCrate').value) || 0;
        const currency = document.getElementById('currency').value.trim() || '₦';
        
        // 验证
        if (piecesPerCrate <= 0) {
            toastr.error('Pieces per crate must be greater than 0');
            return;
        }
        
        if (sellingPricePerCrate <= 0 || sellingPricePerPiece <= 0 || costPerCrate <= 0) {
            toastr.error('Prices must be greater than 0');
            return;
        }
        
        // 检查权限
        if (authManager.userRole !== 'admin' && authManager.userRole !== 'manager') {
            toastr.error('Only Admin and Manager can change settings');
            return;
        }
        
        const settings = {
            pieces_per_crate: piecesPerCrate,
            selling_price_per_crate: sellingPricePerCrate,
            selling_price_per_piece: sellingPricePerPiece,
            cost_per_crate: costPerCrate,
            currency: currency,
            updated_at: firebase.firestore.FieldValue.serverTimestamp(),
            updated_by: authManager.currentUser.uid,
            updated_by_name: authManager.userData.name
        };
        
        try {
            await db.collection('settings').doc('pricing').set(settings, { merge: true });
            
            // 更新本地缓存
            authManager.pricingSettings = settings;
            localStorage.setItem('pricing_cache', JSON.stringify(settings));
            
            toastr.success('Pricing settings updated successfully!');
            
            // 记录活动
            await db.collection('activities').add({
                action: 'pricing_updated',
                details: settings,
                user_id: authManager.currentUser.uid,
                user_name: authManager.userData.name,
                user_role: authManager.userRole,
                branch: 'main',
                timestamp: firebase.firestore.FieldValue.serverTimestamp(),
                reference: 'pricing_update'
            });
            
        } catch (error) {
            console.error('Error updating pricing settings:', error);
            toastr.error('Failed to update settings');
        }
    }

    static async loadSystemSettings() {
        const settingsContainer = document.getElementById('settingsContainer');
        
        settingsContainer.innerHTML = `
            <div style="background: white; border-radius: 10px; padding: 20px;">
                <h3 style="margin-bottom: 20px;">System Settings</h3>
                
                <div style="margin-bottom: 20px;">
                    <h5>Business Information</h5>
                    <div class="form-group">
                        <label>Business Name</label>
                        <input type="text" class="form-control" placeholder="Enter business name">
                    </div>
                </div>
                
                <div style="margin-bottom: 20px;">
                    <h5>Inventory Settings</h5>
                    <div class="form-group">
                        <label>Low Stock Threshold (Crates)</label>
                        <input type="number" class="form-control" value="10" min="1">
                        <small>Show warning when stock falls below this level</small>
                    </div>
                </div>
                
                <div style="margin-bottom: 20px;">
                    <h5>User Management</h5>
                    <p>Only Admin can manage system settings.</p>
                </div>
                
                ${authManager.userRole === 'admin' ? `
                    <div>
                        <button class="btn btn-primary">
                            <i class="fas fa-save"></i> Save System Settings
                        </button>
                    </div>
                ` : ''}
            </div>
        `;
    }
}