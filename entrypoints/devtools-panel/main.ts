interface CSPData {
  url: string;
  headers: string[];
  metaTags: string[];
  timestamp: string;
}

interface CSPDirective {
  name: string;
  values: string[];
}

class CSPDevToolsPanel {
  private container: HTMLElement;
  private statusElement: HTMLElement;
  private noDataElement: HTMLElement;
  private currentTabId: number | null = null;

  constructor() {
    this.container = document.getElementById('cspContainer') as HTMLElement;
    this.statusElement = document.getElementById('status') as HTMLElement;
    this.noDataElement = document.getElementById('noData') as HTMLElement;
    
    this.init();
  }

  private async init() {
    this.setStatus('Initializing...');
    
    // Get the current tab ID
    const tabs = await browser.tabs.query({ active: true, currentWindow: true });
    if (tabs[0]?.id) {
      this.currentTabId = tabs[0].id;
      this.loadCSPData();
    } else {
      this.setStatus('No active tab found');
    }

    // Listen for CSP data updates
    browser.runtime.onMessage.addListener((message) => {
      if (message.type === 'CSP_DATA_UPDATE' && message.tabId === this.currentTabId) {
        this.displayCSPData(message.data);
      }
    });
  }

  private async loadCSPData() {
    if (!this.currentTabId) return;

    try {
      this.setStatus('Loading CSP data...');
      
      const response = await browser.runtime.sendMessage({
        type: 'GET_CSP_DATA',
        tabId: this.currentTabId
      });

      if (response?.data) {
        this.displayCSPData(response.data);
      } else {
        this.showNoData();
      }
    } catch (error) {
      console.error('Error loading CSP data:', error);
      this.setStatus('Error loading data');
    }
  }

  private displayCSPData(data: CSPData) {
    this.setStatus('CSP data loaded');
    this.noDataElement.style.display = 'none';
    
    this.container.innerHTML = '';
    
    // Add URL info
    this.addURLInfo(data);
    
    // Add headers section
    if (data.headers.length > 0) {
      this.addCSPSection('HTTP Headers', '🌐', data.headers, 'header');
    }
    
    // Add meta tags section
    if (data.metaTags.length > 0) {
      this.addCSPSection('Meta Tags', '🏷️', data.metaTags, 'meta');
    }
    
    // Show timestamp
    this.addTimestamp(data.timestamp);
  }

  private addURLInfo(data: CSPData) {
    const urlInfo = document.createElement('div');
    urlInfo.className = 'url-info';
    urlInfo.innerHTML = `
      <h4>Current Page</h4>
      <p>${data.url}</p>
    `;
    this.container.appendChild(urlInfo);
  }

  private addCSPSection(title: string, icon: string, rules: string[], source: string) {
    const section = document.createElement('div');
    section.className = 'csp-section';
    
    const header = document.createElement('div');
    header.className = 'csp-section-header';
    header.innerHTML = `
      <div class="csp-section-title">
        <span class="csp-section-icon">${icon}</span>
        ${title}
      </div>
      <span class="csp-section-count">${rules.length}</span>
    `;
    
    const content = document.createElement('div');
    content.className = 'csp-content';
    
    rules.forEach((rule, index) => {
      const ruleElement = this.createCSPRule(rule, source, index + 1);
      content.appendChild(ruleElement);
    });
    
    section.appendChild(header);
    section.appendChild(content);
    this.container.appendChild(section);
  }

  private createCSPRule(rule: string, source: string, index: number): HTMLElement {
    const ruleElement = document.createElement('div');
    ruleElement.className = 'csp-rule';
    
    const header = document.createElement('div');
    header.className = 'csp-rule-header';
    header.innerHTML = `
      <span class="csp-rule-type">${source.toUpperCase()}</span>
      <span class="csp-rule-source">Rule ${index}</span>
    `;
    
    const content = document.createElement('div');
    content.className = 'csp-rule-content';
    
    // Parse and highlight CSP directives
    const highlightedRule = this.highlightCSPDirectives(rule);
    content.innerHTML = highlightedRule;
    
    ruleElement.appendChild(header);
    ruleElement.appendChild(content);
    
    return ruleElement;
  }

  private highlightCSPDirectives(rule: string): string {
    // Common CSP directives
    const directives = [
      'default-src', 'script-src', 'style-src', 'img-src', 'font-src',
      'connect-src', 'media-src', 'object-src', 'frame-src', 'worker-src',
      'child-src', 'manifest-src', 'base-uri', 'form-action', 'frame-ancestors',
      'upgrade-insecure-requests', 'block-all-mixed-content', 'require-trusted-types-for',
      'sandbox', 'report-uri', 'report-to', 'require-sri-for', 'trusted-types'
    ];
    
    let highlighted = rule;
    
    // Highlight directives
    directives.forEach(directive => {
      const regex = new RegExp(`\\b${directive}\\b`, 'gi');
      highlighted = highlighted.replace(regex, `<span class="csp-directive">${directive}</span>`);
    });
    
    // Highlight common values
    const values = ['self', 'unsafe-inline', 'unsafe-eval', 'none', 'strict-dynamic', 'nonce-', 'sha256-', 'sha384-', 'sha512-'];
    values.forEach(value => {
      const regex = new RegExp(`\\b${value.replace('-', '\\-')}\\b`, 'gi');
      highlighted = highlighted.replace(regex, `<span class="csp-value">${value}</span>`);
    });
    
    return highlighted;
  }

  private addTimestamp(timestamp: string) {
    const timestampElement = document.createElement('div');
    timestampElement.className = 'timestamp';
    timestampElement.textContent = `Last updated: ${new Date(timestamp).toLocaleString()}`;
    this.container.appendChild(timestampElement);
  }

  private showNoData() {
    this.setStatus('No CSP data found');
    this.noDataElement.style.display = 'block';
    this.container.innerHTML = '';
    this.container.appendChild(this.noDataElement);
  }

  private setStatus(message: string) {
    this.statusElement.textContent = message;
  }
}

// Initialize the panel when the page loads
document.addEventListener('DOMContentLoaded', () => {
  new CSPDevToolsPanel();
});
