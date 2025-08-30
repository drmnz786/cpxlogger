// CPXLogger Dashboard JavaScript
class Dashboard {
    constructor() {
        this.currentPage = 1;
        this.currentPlatform = 'all';
        this.logsPerPage = 20;
        this.statsInterval = null;
        this.logsInterval = null;
        
        this.init();
    }
    
    init() {
        this.bindEvents();
        this.loadStats();
        this.loadLogs();
        
        // Set up periodic refreshes
        this.statsInterval = setInterval(() => this.loadStats(), 5000);
        this.logsInterval = setInterval(() => this.loadLogs(), 10000);
    }
    
    bindEvents() {
        // Platform filter
        document.getElementById('platform-filter').addEventListener('change', (e) => {
            this.currentPlatform = e.target.value;
            this.currentPage = 1;
            this.loadLogs();
        });
        
        // Refresh button
        document.getElementById('refresh-btn').addEventListener('click', () => {
            this.loadStats();
            this.loadLogs();
        });
        
        // Pagination buttons
        document.getElementById('prev-btn').addEventListener('click', () => {
            if (this.currentPage > 1) {
                this.currentPage--;
                this.loadLogs();
            }
        });
        
        document.getElementById('next-btn').addEventListener('click', () => {
            this.currentPage++;
            this.loadLogs();
        });
        
        // Copy endpoint URL
        document.getElementById('copy-endpoint').addEventListener('click', () => {
            const url = `${window.location.origin}/webhook`;
            navigator.clipboard.writeText(url).then(() => {
                const btn = document.getElementById('copy-endpoint');
                const originalText = btn.innerHTML;
                btn.innerHTML = '<i class="fas fa-check"></i> Copied!';
                setTimeout(() => {
                    btn.innerHTML = originalText;
                }, 2000);
            });
        });
    }
    
    async loadStats() {
        try {
            const response = await fetch('/api/stats');
            const data = await response.json();
            
            this.updateStats(data);
        } catch (error) {
            console.error('Error loading stats:', error);
        }
    }
    
    async loadLogs() {
        try {
            const params = new URLSearchParams({
                platform: this.currentPlatform,
                page: this.currentPage,
                limit: this.logsPerPage
            });
            
            const response = await fetch(`/api/logs?${params}`);
            const data = await response.json();
            
            this.updateLogs(data);
        } catch (error) {
            console.error('Error loading logs:', error);
        }
    }
    
    updateStats(data) {
        // Update total earnings
        document.getElementById('total-earnings').textContent = `$${data.totalEarnings.toFixed(2)}`;
        
        // Update total webhooks
        document.getElementById('total-webhooks').textContent = data.totalWebhooks;
        
        // Calculate hourly rate (last hour)
        const currentHour = new Date().getHours();
        const hourlyRate = data.hourlyEarnings[currentHour]?.amount || 0;
        document.getElementById('hourly-rate').textContent = `$${hourlyRate.toFixed(2)}`;
        
        // Count active platforms (platforms with earnings)
        const activePlatforms = data.platformEarnings.filter(p => p.amount > 0).length;
        document.getElementById('active-platforms').textContent = activePlatforms;
        
        // Update platform stats
        this.updatePlatformStats(data.platformEarnings);
        
        // Update last webhook time
        if (data.totalWebhooks > 0) {
            document.getElementById('last-webhook').textContent = 'Just now';
        }
    }
    
    updatePlatformStats(platformEarnings) {
        const container = document.getElementById('platform-stats');
        container.innerHTML = '';
        
        // Define platform colors
        const platformColors = {
            bitlabs: '#38bdf8',
            freecash: '#4ade80',
            prizerebel: '#fbbf24',
            cpx: '#a855f7',
            pollfish: '#f87171'
        };
        
        platformEarnings.forEach(platform => {
            if (platform.amount > 0) {
                const statElement = document.createElement('div');
                statElement.className = 'platform-stat';
                
                statElement.innerHTML = `
                    <div class="platform-name">
                        <span class="platform-dot" style="background: ${platformColors[platform.platform] || '#94a3b8'}"></span>
                        ${platform.platform}
                    </div>
                    <div class="platform-amount">$${platform.amount.toFixed(2)}</div>
                `;
                
                container.appendChild(statElement);
            }
        });
        
        if (container.children.length === 0) {
            container.innerHTML = '<div class="no-data">No earnings data yet</div>';
        }
    }
    
    updateLogs(data) {
        const container = document.getElementById('logs-container');
        container.innerHTML = '';
        
        if (data.logs.length === 0) {
            container.innerHTML = '<div class="log-entry"><div class="log-message">No webhooks found</div></div>';
            return;
        }
        
        data.logs.forEach(log => {
            const logElement = document.createElement('div');
            logElement.className = 'log-entry';
            
            // Format timestamp
            const logDate = new Date(log.timestamp);
            const timeString = logDate.toLocaleTimeString();
            
            logElement.innerHTML = `
                <div class="log-platform">${log.platform}</div>
                <div class="log-message">$${log.amount.toFixed(2)} - ${log.user_id} (${log.transaction_id})</div>
                <div class="log-time">${timeString}</div>
            `;
            
            container.appendChild(logElement);
        });
        
        // Update pagination controls
        this.updatePagination(data);
    }
    
    updatePagination(data) {
        const prevBtn = document.getElementById('prev-btn');
        const nextBtn = document.getElementById('next-btn');
        const pageInfo = document.getElementById('page-info');
        
        prevBtn.disabled = this.currentPage <= 1;
        nextBtn.disabled = this.currentPage >= data.totalPages;
        
        pageInfo.textContent = `Page ${data.page} of ${data.totalPages}`;
    }
}

// Initialize dashboard when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    new Dashboard();
});