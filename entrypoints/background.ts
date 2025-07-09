export default defineBackground({
  main() {
    // Store CSP data for each tab
    const tabCSPData = new Map<number, any>();

    // Track the last URL for each tab to detect navigation
    const tabLastUrl = new Map<number, string>();

    // Track CSP loading state for each tab
    const tabCSPState = new Map<number, {
      url: string;
      hasHeaders: boolean;
      hasMetaTags: boolean;
    }>();

    // Helper to update and send CSP data if available
    function maybeSendCSP(tabId: number) {
      const state = tabCSPState.get(tabId);
      const cspData = tabCSPData.get(tabId);
      if (!state || !cspData) return;
      // Only send if at least one of headers or meta tags is present for the current URL
      if ((state.hasHeaders || state.hasMetaTags) && state.url === cspData.url) {
        browser.runtime.sendMessage({
          type: 'CSP_DATA_UPDATE',
          tabId: tabId,
          data: cspData
        }).catch(() => {});
      }
    }

    // Capture CSP headers from HTTP requests
    browser.webRequest.onHeadersReceived.addListener(
      (details) => {
        const tabId = details.tabId;
        if (tabId === -1) return undefined; // Skip non-tab requests
        if (details.type !== 'main_frame') return undefined;

        const cspHeaders: string[] = [];
        details.responseHeaders?.forEach(header => {
          const name = header.name.toLowerCase();
          if (name === 'content-security-policy') {
            if (header.value) {
              cspHeaders.push(header.value);
            }
          }
        });

        if (cspHeaders.length > 0) {
          let cspData = tabCSPData.get(tabId);
          if (!cspData) {
            cspData = {
              url: details.url,
              headers: [],
              metaTags: [],
              timestamp: new Date().toISOString()
            };
          }
          cspHeaders.forEach(header => {
            if (!cspData.headers.includes(header)) {
              cspData.headers.push(header);
            }
          });
          cspData.timestamp = new Date().toISOString();
          cspData.url = details.url;
          tabCSPData.set(tabId, cspData);

          // Update state
          tabCSPState.set(tabId, {
            url: details.url,
            hasHeaders: true,
            hasMetaTags: tabCSPState.get(tabId)?.hasMetaTags || false
          });
          maybeSendCSP(tabId);
        }
        return undefined;
      },
      { urls: ['<all_urls>'] },
      ['responseHeaders']
    );

    // Listen for messages from content scripts
    browser.runtime.onMessage.addListener((message, sender) => {
      if (message.type === 'CSP_DATA' && sender.tab) {
        const tabId = sender.tab.id;
        if (tabId) {
          let cspData = tabCSPData.get(tabId);
          if (!cspData) {
            cspData = {
              url: message.data.url,
              headers: [],
              metaTags: [],
              timestamp: new Date().toISOString()
            };
          }
          cspData.metaTags = message.data.metaTags;
          cspData.timestamp = new Date().toISOString();
          cspData.url = message.data.url;
          tabCSPData.set(tabId, cspData);

          // Update state
          tabCSPState.set(tabId, {
            url: message.data.url,
            hasHeaders: tabCSPState.get(tabId)?.hasHeaders || false,
            hasMetaTags: true
          });
          maybeSendCSP(tabId);
        }
      }
    });

    // Listen for devtools panel requests
    browser.runtime.onMessage.addListener((message, sender) => {
      if (message.type === 'GET_CSP_DATA' && sender.tab) {
        const tabId = message.tabId;
        const data = tabCSPData.get(tabId);
        return Promise.resolve({ data });
      }
    });

    // Clean up data when tabs are closed
    browser.tabs.onRemoved.addListener((tabId) => {
      tabCSPData.delete(tabId);
      tabLastUrl.delete(tabId);
      tabCSPState.delete(tabId);
    });

    // Clear CSP data and state when tabs are updated (navigated)
    browser.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      if (changeInfo.url) {
        const lastUrl = tabLastUrl.get(tabId);
        if (lastUrl && changeInfo.url !== lastUrl) {
          tabCSPData.delete(tabId);
          tabCSPState.delete(tabId);
        }
        tabLastUrl.set(tabId, changeInfo.url);
      }
    });
  }
});
