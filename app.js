class AristaDNSHub {
    constructor() {
        this.dnsData = [];
        this.filteredData = [];
        this.currentPage = 1;
        this.pageSize = 30;
        this.currentFilter = 'all';
        this.searchQuery = '';
        this.language = this.getSavedLanguage();
        this.metadata = { total: 0, updated_at: null };
        this.stats = null;
        this.toastTimer = null;
        this.listenersReady = false;
        this.init();
    }

    getSavedLanguage() {
        try {
            const saved = localStorage.getItem('arista-dns-language');
            return saved === 'en' ? 'en' : 'fa';
        } catch (error) {
            return 'fa';
        }
    }

    async init() {
        this.setupEventListeners();
        this.applyLanguage();
        const retryButton = document.getElementById('retryBtn');
        if (retryButton) retryButton.disabled = true;

        try {
            await this.loadData();
            this.filterData();
            this.render();
            const modal = document.getElementById('errorModal');
            if (modal) modal.classList.remove('visible');
        } catch (error) {
            console.error('Failed to initialize DNS Hub:', error);
            this.showError();
        } finally {
            if (retryButton) retryButton.disabled = false;
        }
    }

    async loadData() {
        const response = await fetch('data/dns.json', { cache: 'no-cache' });
        if (!response.ok) throw new Error('Failed to load DNS data');

        const data = await response.json();
        if (!data || !Array.isArray(data.dns)) {
            throw new Error('DNS data has an invalid format');
        }

        this.dnsData = data.dns;
        this.metadata = {
            total: Number.isFinite(data.total) ? data.total : this.dnsData.length,
            updated_at: data.updated_at || null
        };

        this.stats = null;
        try {
            const statsResponse = await fetch('data/stats.json', { cache: 'no-cache' });
            if (statsResponse.ok) this.stats = await statsResponse.json();
        } catch (error) {
            console.warn('Failed to load DNS statistics:', error);
        }

        this.filteredData = [...this.dnsData];
    }

    setupEventListeners() {
        if (this.listenersReady) return;
        this.listenersReady = true;

        const searchInput = document.getElementById('searchInput');
        if (searchInput) {
            searchInput.addEventListener('input', event => {
                this.searchQuery = event.target.value.trim().toLowerCase();
                this.currentPage = 1;
                this.filterData();
                this.render();
            });
        }

        document.querySelectorAll('.filter-btn').forEach(button => {
            button.addEventListener('click', () => {
                document.querySelectorAll('.filter-btn').forEach(item => item.classList.remove('active'));
                button.classList.add('active');
                this.currentFilter = button.dataset.filter || 'all';
                this.currentPage = 1;
                this.filterData();
                this.render();
                this.updateFilterLabel();
            });
        });

        const previous = document.getElementById('prevPage');
        if (previous) {
            previous.addEventListener('click', () => {
                if (this.currentPage > 1) {
                    this.currentPage--;
                    this.render();
                    this.scrollToResults();
                }
            });
        }

        const next = document.getElementById('nextPage');
        if (next) {
            next.addEventListener('click', () => {
                const pages = Math.max(1, Math.ceil(this.filteredData.length / this.pageSize));
                if (this.currentPage < pages) {
                    this.currentPage++;
                    this.render();
                    this.scrollToResults();
                }
            });
        }

        const languageToggle = document.getElementById('languageToggle');
        if (languageToggle) {
            languageToggle.addEventListener('click', () => {
                this.language = this.language === 'fa' ? 'en' : 'fa';
                try {
                    localStorage.setItem('arista-dns-language', this.language);
                } catch (error) {
                    console.warn('Language preference could not be saved:', error);
                }
                this.applyLanguage();
                this.render();
            });
        }

        const retryButton = document.getElementById('retryBtn');
        if (retryButton) retryButton.addEventListener('click', () => this.init());

        const container = document.getElementById('dnsContainer');
        if (container) {
            container.addEventListener('click', event => {
                const button = event.target.closest('.copy-btn');
                if (!button) return;
                this.copyToClipboard(button.dataset.copy || '', button);
            });
        }
    }

    get t() {
        const translations = {
            fa: {
                brandSubtitle: 'مرجع هوشمند DNS', liveData: 'پایگاه داده در دسترس',
                eyebrow: 'مرکز دسترسی به DNSهای عمومی', heroTitle: 'دنیای DNS،', heroAccent: 'یک‌جا و در دسترس',
                heroDescription: 'جست‌وجو، بررسی و دریافت سریع سرویس‌های DNS عمومی با فیلترهای دقیق و اطلاعات به‌روز.',
                overviewKicker: 'نمای کلی', overviewTitle: 'آمار پایگاه داده', lastUpdated: 'آخرین بروزرسانی',
                statTotal: 'مجموع DNSها', statTotalFoot: 'رکورد در پایگاه داده', statIpFoot: 'آدرس ثبت‌شده',
                statAdBlock: 'مسدودسازی تبلیغات', statFamily: 'خانوادگی', statSecurity: 'امنیتی', statFilteredFoot: 'DNS فیلترشده',
                directoryKicker: 'فهرست سرویس‌ها', directoryTitle: 'DNS موردنظرت را پیدا کن',
                directoryDescription: 'از جست‌وجو یا فیلترها برای محدود کردن نتایج استفاده کن.',
                resultsLabel: 'DNS در دسترس', searchPlaceholder: 'جست‌وجو بر اساس آدرس، نام سرویس یا پروتکل...',
                filterBy: 'فیلتر بر اساس', filterAll: 'همه', showingAll: 'نمایش همه سرویس‌ها',
                databaseLabel: 'پایگاه داده Arista', emptyTitle: 'موردی پیدا نشد',
                emptyDescription: 'عبارت جست‌وجو یا فیلتر انتخابی را تغییر بده.',
                previous: 'قبلی', next: 'بعدی', telegram: 'عضویت در کانال تلگرام', repository: 'مخزن GitHub',
                footerNote: 'ساخته‌شده برای دسترسی ساده‌تر به DNS',
                errorTitle: 'بارگذاری اطلاعات ناموفق بود',
                errorDescription: 'اتصال اینترنت را بررسی و دوباره تلاش کن.', retry: 'تلاش مجدد',
                copied: 'کپی شد', copyFailed: 'کپی انجام نشد', copy: 'کپی',
                doh: 'آدرس DoH', dot: 'آدرس DoT', address: 'IP / آدرس',
                active: 'فعال در داده‌ها', inactive: 'غیرفعال', unknown: 'وضعیت نامشخص',
                page: 'صفحه', of: 'از', noEndpoint: 'آدرس قابل نمایش موجود نیست',
                allServices: 'نمایش همه سرویس‌ها'
            },
            en: {
                brandSubtitle: 'Smart DNS Directory', liveData: 'Database available',
                eyebrow: 'PUBLIC DNS DIRECTORY', heroTitle: 'The DNS universe,', heroAccent: 'all in one place',
                heroDescription: 'Discover, search and access public DNS resolvers with precise filters and regularly updated data.',
                overviewKicker: 'OVERVIEW', overviewTitle: 'Database statistics', lastUpdated: 'Last updated',
                statTotal: 'Total DNS', statTotalFoot: 'records in database', statIpFoot: 'registered addresses',
                statAdBlock: 'Ad blocking', statFamily: 'Family', statSecurity: 'Security', statFilteredFoot: 'filtered DNS',
                directoryKicker: 'RESOLVER DIRECTORY', directoryTitle: 'Find the right DNS',
                directoryDescription: 'Search or use filters to narrow down the available resolvers.',
                resultsLabel: 'DNS available', searchPlaceholder: 'Search by address, provider or protocol...',
                filterBy: 'FILTER BY', filterAll: 'All', showingAll: 'Showing all resolvers',
                databaseLabel: 'Arista database', emptyTitle: 'No results found',
                emptyDescription: 'Try changing your search term or selected filter.',
                previous: 'Previous', next: 'Next', telegram: 'Join our Telegram channel', repository: 'GitHub repository',
                footerNote: 'Built to make DNS access simpler',
                errorTitle: 'Unable to load DNS data',
                errorDescription: 'Check your internet connection and try again.', retry: 'Try again',
                copied: 'Copied', copyFailed: 'Copy failed', copy: 'Copy',
                doh: 'DoH endpoint', dot: 'DoT endpoint', address: 'IP / Address',
                active: 'Marked active', inactive: 'Inactive', unknown: 'Status unknown',
                page: 'Page', of: 'of', noEndpoint: 'No address available',
                allServices: 'Showing all resolvers'
            }
        };
        return translations[this.language];
    }

    applyLanguage() {
        const isEnglish = this.language === 'en';
        document.documentElement.lang = this.language;
        document.documentElement.dir = isEnglish ? 'ltr' : 'rtl';
        document.body.dir = isEnglish ? 'ltr' : 'rtl';

        document.querySelectorAll('[data-i18n]').forEach(element => {
            const key = element.dataset.i18n;
            if (this.t[key]) element.textContent = this.t[key];
        });

        const search = document.getElementById('searchInput');
        if (search) {
            search.placeholder = this.t.searchPlaceholder;
            search.setAttribute('aria-label', this.t.searchPlaceholder);
        }

        const languageLabel = document.getElementById('languageLabel');
        if (languageLabel) languageLabel.textContent = isEnglish ? 'FA' : 'EN';

        const languageToggle = document.getElementById('languageToggle');
        if (languageToggle) languageToggle.setAttribute('aria-label', isEnglish ? 'تغییر زبان به فارسی' : 'Switch language to English');

        const year = document.getElementById('currentYear');
        if (year) year.textContent = new Date().getFullYear();

        document.querySelectorAll('.filter-btn').forEach(button => {
            if (button.dataset.filter === 'all') button.textContent = this.t.filterAll;
        });

        this.updateFilterLabel();
        this.updatePagination();
    }

    formatNumber(value) {
        const number = Number(value) || 0;
        return new Intl.NumberFormat(this.language === 'fa' ? 'fa-IR' : 'en-US').format(number);
    }

    formatDate(dateString) {
        if (!dateString) return this.language === 'fa' ? 'نامشخص' : 'Unknown';
        const date = new Date(dateString);
        if (Number.isNaN(date.getTime())) return String(dateString);
        return new Intl.DateTimeFormat(this.language === 'fa' ? 'fa-IR' : 'en-GB', {
            year: 'numeric', month: 'short', day: 'numeric',
            hour: '2-digit', minute: '2-digit', timeZone: 'UTC'
        }).format(date) + ' UTC';
    }

    updateStats() {
        const stats = this.stats || {};
        this.setText('dashTotal', this.formatNumber(stats.total_dns ?? this.metadata.total));
        this.setText('dashIPv4', this.formatNumber(stats.total_ipv4));
        this.setText('dashIPv6', this.formatNumber(stats.total_ipv6));
        this.setText('dashDoH', this.formatNumber(stats.total_doh));
        this.setText('dashDoT', this.formatNumber(stats.total_dot));
        this.setText('dashDNSCrypt', this.formatNumber(stats.total_dnscrypt));
        this.setText('dashAdBlock', this.formatNumber(stats.total_adblock));
        this.setText('dashFamily', this.formatNumber(stats.total_family));
        this.setText('dashSecurity', this.formatNumber(stats.total_security));
        this.setText('totalDns', this.formatNumber(this.metadata.total));
        this.setText('lastUpdated', this.formatDate(this.metadata.updated_at || stats.last_updated));
    }

    setText(id, value) {
        const element = document.getElementById(id);
        if (element) element.textContent = value ?? '';
    }

    filterData() {
        this.filteredData = this.dnsData.filter(dns => {
            const categories = Array.isArray(dns.categories) ? dns.categories : [];
            const protocols = Array.isArray(dns.protocols) ? dns.protocols : [];
            const matchesFilter = this.currentFilter === 'all' ||
                (this.currentFilter === 'IPv4' && dns.type === 'IPv4') ||
                (this.currentFilter === 'IPv6' && dns.type === 'IPv6') ||
                categories.includes(this.currentFilter) ||
                protocols.includes(this.currentFilter);

            if (!matchesFilter) return false;
            if (!this.searchQuery) return true;

            const searchable = [
                dns.address, dns.provider, dns.name, dns.doh_url, dns.dot,
                dns.hostname, dns.port, dns.path, dns.type, dns.protocol,
                dns.description, dns.status,
                ...(Array.isArray(dns.categories) ? dns.categories : []),
                ...(Array.isArray(dns.protocols) ? dns.protocols : []),
                ...(Array.isArray(dns.sources) ? dns.sources : [])
            ].filter(value => value !== null && value !== undefined)
                .map(value => String(value).toLowerCase());

            return searchable.some(value => value.includes(this.searchQuery));
        });
        const pages = Math.max(1, Math.ceil(this.filteredData.length / this.pageSize));
        this.currentPage = Math.min(this.currentPage, pages);
    }

    render() {
        this.updateStats();
        this.renderDNS();
        this.updatePagination();
        this.updateFilterLabel();
    }

    updateFilterLabel() {
        const label = document.getElementById('activeFilterLabel');
        if (!label) return;
        if (this.currentFilter === 'all') {
            label.textContent = this.t.allServices;
            return;
        }
        const activeButton = document.querySelector('.filter-btn.active');
        label.textContent = (activeButton ? activeButton.textContent : this.currentFilter);
    }

    renderDNS() {
        const container = document.getElementById('dnsContainer');
        const emptyState = document.getElementById('emptyState');
        if (!container || !emptyState) return;

        const start = (this.currentPage - 1) * this.pageSize;
        const pageData = this.filteredData.slice(start, start + this.pageSize);

        if (!pageData.length) {
            container.innerHTML = '';
            emptyState.style.display = 'block';
            return;
        }

        emptyState.style.display = 'none';
        container.innerHTML = pageData.map(dns => this.createDNSCard(dns)).join('');
    }

    createDNSCard(dns) {
        const categories = Array.isArray(dns.categories) ? dns.categories : [];
        const protocols = Array.isArray(dns.protocols) ? dns.protocols : [];
        const provider = dns.provider || dns.name || (this.language === 'fa' ? 'ارائه‌دهنده نامشخص' : 'Unknown provider');
        const status = String(dns.status || '').toLowerCase();
        const isActive = status === 'active' || status === 'true' || status === 'online';
        const isInactive = status === 'inactive' || status === 'false' || status === 'offline' || status === 'disabled';
        const statusClass = isActive ? '' : (isInactive ? 'status-inactive' : 'status-unknown');
        const statusLabel = isActive ? this.t.active : (isInactive ? this.t.inactive : this.t.unknown);
        const categoryHtml = categories.map(item => '<span class="category-badge">' + this.escapeHtml(item) + '</span>').join('');
        const protocolHtml = protocols.map(item => '<span class="protocol-badge">' + this.escapeHtml(item) + '</span>').join('');
        const endpoints = this.getEndpoints(dns);
        const endpointsHtml = endpoints.length
            ? endpoints.map(endpoint => this.createEndpointRow(endpoint)).join('')
            : '<div class="endpoint-row"><span class="endpoint-value">' + this.escapeHtml(this.t.noEndpoint) + '</span></div>';

        return '<article class="dns-card">' +
            '<div class="dns-card-top"><div class="dns-provider">' + this.escapeHtml(provider) + '</div>' +
            '<span class="dns-status ' + statusClass + '">' + this.escapeHtml(statusLabel) + '</span></div>' +
            (dns.description ? '<p class="dns-description">' + this.escapeHtml(dns.description) + '</p>' : '') +
            '<div class="dns-badges">' + categoryHtml + protocolHtml + '</div>' +
            '<div class="endpoint-list">' + endpointsHtml + '</div>' +
            '<div class="dns-footer"><span class="dns-type">' + this.escapeHtml(dns.type || dns.protocol || 'DNS') + '</span>' +
            '<span>' + this.escapeHtml(dns.hostname || '') + '</span></div>' +
            '</article>';
    }

    getEndpoints(dns) {
        const endpoints = [];
        const add = (kind, value) => {
            if (typeof value !== 'string' || !value.trim()) return;
            if (endpoints.some(item => item.value === value.trim())) return;
            endpoints.push({ kind, value: value.trim() });
        };
        add(this.t.doh, dns.doh_url);
        add(this.t.dot, dns.dot);
        add(this.t.address, dns.address);
        return endpoints;
    }

    createEndpointRow(endpoint) {
        return '<div class="endpoint-row">' +
            '<div class="endpoint-main"><span class="endpoint-kind">' + this.escapeHtml(endpoint.kind) + '</span>' +
            '<span class="endpoint-value">' + this.escapeHtml(endpoint.value) + '</span></div>' +
            '<button class="copy-btn" type="button" data-copy="' + this.escapeHtml(endpoint.value) + '" aria-label="' + this.escapeHtml(this.t.copy) + '" title="' + this.escapeHtml(this.t.copy) + '">⧉</button>' +
            '</div>';
    }

    updatePagination() {
        const totalPages = Math.max(1, Math.ceil(this.filteredData.length / this.pageSize));
        const previous = document.getElementById('prevPage');
        const next = document.getElementById('nextPage');
        const pageInfo = document.getElementById('pageInfo');

        if (previous) previous.disabled = this.currentPage <= 1;
        if (next) next.disabled = this.currentPage >= totalPages;
        if (pageInfo) {
            pageInfo.textContent = this.t.page + ' ' + this.formatNumber(this.currentPage) + ' ' +
                this.t.of + ' ' + this.formatNumber(totalPages);
        }
    }

    async copyToClipboard(value, button) {
        if (!value) return;
        try {
            if (navigator.clipboard && window.isSecureContext) {
                await navigator.clipboard.writeText(value);
            } else {
                const textarea = document.createElement('textarea');
                textarea.value = value;
                textarea.style.position = 'fixed';
                textarea.style.opacity = '0';
                document.body.appendChild(textarea);
                textarea.select();
                const copied = document.execCommand('copy');
                textarea.remove();
                if (!copied) throw new Error('Clipboard command failed');
            }

            if (button) {
                button.classList.add('copied');
                button.textContent = '✓';
                button.setAttribute('aria-label', this.t.copied);
                window.setTimeout(() => {
                    button.classList.remove('copied');
                    button.textContent = '⧉';
                    button.setAttribute('aria-label', this.t.copy);
                }, 1600);
            }
            this.showToast(this.t.copied);
        } catch (error) {
            console.error('Failed to copy DNS endpoint:', error);
            this.showToast(this.t.copyFailed);
        }
    }

    showToast(message) {
        const toast = document.getElementById('toast');
        if (!toast) return;
        toast.textContent = message;
        toast.classList.add('show');
        window.clearTimeout(this.toastTimer);
        this.toastTimer = window.setTimeout(() => toast.classList.remove('show'), 1800);
    }

    scrollToResults() {
        const heading = document.querySelector('.directory-heading');
        if (heading) heading.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    showError() {
        const modal = document.getElementById('errorModal');
        if (modal) modal.classList.add('visible');
    }

    escapeHtml(value) {
        return String(value ?? '')
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#039;');
    }
}

document.addEventListener('DOMContentLoaded', () => {
    window.aristaDNSHub = new AristaDNSHub();
});