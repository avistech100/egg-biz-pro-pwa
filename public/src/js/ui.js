class UIManager {
    static init() {
        this.initToastr();
        this.initModals();
        this.initSidebar();
    }

    static initToastr() {
        toastr.options = {
            positionClass: 'toast-top-right',
            progressBar: true,
            timeOut: 3000,
            extendedTimeOut: 1000,
            closeButton: true,
            newestOnTop: true
        };
    }

    static initModals() {
        // Close modal when clicking outside
        document.addEventListener('click', (event) => {
            const modal = document.getElementById('actionModal');
            if (event.target === modal) {
                modal.classList.remove('active');
            }
        });

        // Close modal with Escape key
        document.addEventListener('keydown', (event) => {
            if (event.key === 'Escape') {
                const modal = document.getElementById('actionModal');
                modal.classList.remove('active');
            }
        });
    }

    static initSidebar() {
        // Close sidebar when clicking on nav link (on mobile)
        document.querySelectorAll('.nav-link').forEach(link => {
            link.addEventListener('click', () => {
                if (window.innerWidth <= 768) {
                    document.getElementById('sidebar').classList.remove('active');
                }
            });
        });
    }

    static showLoading(containerId, message = 'Loading...') {
        const container = document.getElementById(containerId);
        if (container) {
            container.innerHTML = `
                <div style="text-align: center; padding: 40px;">
                    <div class="spinner" style="border: 4px solid #f3f3f3; border-top: 4px solid #FFD700; border-radius: 50%; width: 40px; height: 40px; animation: spin 1s linear infinite; margin: 0 auto 20px;"></div>
                    <p>${message}</p>
                </div>
                <style>
                    @keyframes spin {
                        0% { transform: rotate(0deg); }
                        100% { transform: rotate(360deg); }
                    }
                </style>
            `;
        }
    }

    static showError(containerId, message, retryCallback = null) {
        const container = document.getElementById(containerId);
        if (container) {
            container.innerHTML = `
                <div style="text-align: center; padding: 40px; color: #F44336;">
                    <i class="fas fa-exclamation-triangle" style="font-size: 48px; margin-bottom: 20px;"></i>
                    <h3>Error</h3>
                    <p>${message}</p>
                    ${retryCallback ? `
                        <button class="btn btn-primary" onclick="${retryCallback}">
                            <i class="fas fa-redo"></i> Retry
                        </button>
                    ` : ''}
                </div>
            `;
        }
    }

    static showEmptyState(containerId, message, icon = 'fas fa-inbox', actionText = null, actionCallback = null) {
        const container = document.getElementById(containerId);
        if (container) {
            container.innerHTML = `
                <div style="text-align: center; padding: 60px 20px; color: #666;">
                    <i class="${icon}" style="font-size: 64px; margin-bottom: 20px; color: #FFD700;"></i>
                    <h3 style="margin-bottom: 10px;">${message}</h3>
                    ${actionText && actionCallback ? `
                        <button class="btn btn-primary" onclick="${actionCallback}" style="margin-top: 20px;">
                            ${actionText}
                        </button>
                    ` : ''}
                </div>
            `;
        }
    }

    static formatCurrency(amount, currency = '₹') {
        if (amount === null || amount === undefined) return `${currency}0`;
        return `${currency}${parseFloat(amount).toLocaleString('en-IN', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        })}`;
    }

    static formatDate(date, includeTime = false) {
        if (!date) return 'N/A';
        
        const d = date.toDate ? date.toDate() : new Date(date);
        
        if (includeTime) {
            return d.toLocaleString('en-IN', {
                day: '2-digit',
                month: '2-digit',
                year: 'numeric',
                hour: '2-digit',
                minute: '2-digit'
            });
        }
        
        return d.toLocaleDateString('en-IN', {
            day: '2-digit',
            month: '2-digit',
            year: 'numeric'
        });
    }

    static createPagination(currentPage, totalPages, callback) {
        if (totalPages <= 1) return '';
        
        let paginationHTML = `
            <div style="display: flex; justify-content: center; align-items: center; gap: 5px;">
                <button class="btn" onclick="${callback}(${currentPage - 1})" 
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
                        onclick="${callback}(${i})"
                        style="min-width: 40px;">
                    ${i}
                </button>
            `;
        }
        
        paginationHTML += `
                <button class="btn" onclick="${callback}(${currentPage + 1})" 
                        ${currentPage === totalPages ? 'disabled' : ''}>
                    <i class="fas fa-chevron-right"></i>
                </button>
            </div>
            <div style="text-align: center; margin-top: 10px; color: #666;">
                Page ${currentPage} of ${totalPages}
            </div>
        `;
        
        return paginationHTML;
    }

    static createSearchBox(placeholder, onSearch) {
        let searchTimeout;
        return `
            <div style="position: relative; max-width: 300px;">
                <input type="text" class="form-control" 
                       placeholder="${placeholder}" 
                       onkeyup="clearTimeout(searchTimeout); searchTimeout = setTimeout(() => { ${onSearch}(this.value) }, 500)">
                <i class="fas fa-search" style="position: absolute; right: 15px; top: 50%; transform: translateY(-50%); color: #666;"></i>
            </div>
        `;
    }

    static createFilterDropdown(options, defaultOption, onChange) {
        let optionsHTML = '';
        options.forEach(option => {
            optionsHTML += `<option value="${option.value}" ${option.value === defaultOption ? 'selected' : ''}>${option.label}</option>`;
        });
        
        return `
            <select class="form-control" onchange="${onChange}(this.value)" style="max-width: 200px;">
                ${optionsHTML}
            </select>
        `;
    }

    static showConfirmationModal(title, message, confirmCallback, cancelCallback = null) {
        const modal = document.getElementById('actionModal');
        const modalBody = document.getElementById('modalBody');
        const modalTitle = document.getElementById('modalTitle');
        
        modalTitle.textContent = title;
        modalBody.innerHTML = `
            <div style="text-align: center; padding: 20px;">
                <i class="fas fa-exclamation-circle" style="font-size: 48px; color: #FF9800; margin-bottom: 20px;"></i>
                <h4 style="margin-bottom: 20px;">${message}</h4>
                <div style="display: flex; gap: 10px; justify-content: center;">
                    <button class="btn" onclick="UIManager.closeModal(); ${cancelCallback ? cancelCallback + '()' : ''}">
                        Cancel
                    </button>
                    <button class="btn btn-primary" onclick="UIManager.closeModal(); ${confirmCallback}()">
                        Confirm
                    </button>
                </div>
            </div>
        `;
        
        modal.classList.add('active');
    }

    static closeModal() {
        document.getElementById('actionModal').classList.remove('active');
    }

    static showSuccessMessage(message) {
        toastr.success(message);
    }

    static showErrorMessage(message) {
        toastr.error(message);
    }

    static showWarningMessage(message) {
        toastr.warning(message);
    }

    static showInfoMessage(message) {
        toastr.info(message);
    }

    static updateNetworkStatus(isOnline) {
        const networkStatus = document.getElementById('networkStatus');
        if (networkStatus) {
            if (isOnline) {
                networkStatus.className = 'network-status online';
                networkStatus.innerHTML = '<i class="fas fa-wifi"></i> <span>Online</span>';
            } else {
                networkStatus.className = 'network-status offline';
                networkStatus.innerHTML = '<i class="fas fa-wifi-slash"></i> <span>Offline</span>';
            }
        }
    }
}

// Initialize UI Manager
UIManager.init();