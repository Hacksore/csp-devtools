export default defineBackground({
  main() {
    // Store CSP data for each tab
    const tabCSPData = new Map<number, any>();

    // Capture CSP headers from HTTP requests
    browser.webRequest.onHeadersReceived.addListener(
      (details) => {
        const tabId = details.tabId;
        if (tabId === -1) return undefined; // Skip non-tab requests

        // Only process main document requests, not assets
        if (details.type !== 'main_frame') return undefined;

        const cspHeaders: string[] = [];
        
        // Check for various CSP header names
        details.responseHeaders?.forEach(header => {
          const name = header.name.toLowerCase();
          if (name === 'content-security-policy' || 
              name === 'content-security-policy-report-only' ||
              name === 'x-content-security-policy') {
            if (header.value) {
              cspHeaders.push(header.value);
            }
          }
        });

        if (cspHeaders.length > 0) {
          // Verify the tab is still on the same URL asynchronously
          browser.tabs.get(tabId).then(tab => {
            if (tab.url !== details.url) {
              return; // Tab has navigated to a different URL
            }

            // Get or create CSP data for this tab
            let cspData = tabCSPData.get(tabId);
            if (!cspData) {
              cspData = {
                url: details.url,
                headers: [],
                metaTags: [],
                timestamp: new Date().toISOString()
              };
            }

            // Add new headers (avoid duplicates)
            cspHeaders.forEach(header => {
              if (!cspData.headers.includes(header)) {
                cspData.headers.push(header);
              }
            });

            // Update timestamp
            cspData.timestamp = new Date().toISOString();
            cspData.url = details.url;

            // Store the updated data
            tabCSPData.set(tabId, cspData);

            // Send to devtools panel if it's open
            browser.runtime.sendMessage({
              type: 'CSP_DATA_UPDATE',
              tabId: tabId,
              data: cspData
            }).catch(() => {
              // Devtools panel might not be open, that's okay
            });
          }).catch(() => {
            // Tab might not exist anymore, ignore
          });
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
          // Get existing data or create new
          let cspData = tabCSPData.get(tabId);
          if (!cspData) {
            cspData = {
              url: message.data.url,
              headers: [],
              metaTags: [],
              timestamp: new Date().toISOString()
            };
          }

          // Update with meta tag data
          cspData.metaTags = message.data.metaTags;
          cspData.timestamp = new Date().toISOString();
          cspData.url = message.data.url;

          tabCSPData.set(tabId, cspData);
          
          // Send to devtools panel if it's open
          browser.runtime.sendMessage({
            type: 'CSP_DATA_UPDATE',
            tabId: tabId,
            data: cspData
          }).catch(() => {
            // Devtools panel might not be open, that's okay
          });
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
    });

    // Track the last URL for each tab to detect navigation
    const tabLastUrl = new Map<number, string>();

    // Clear CSP data when tabs are updated (reloaded, navigated, etc.)
    browser.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
      const lastUrl = tabLastUrl.get(tabId);
      const currentUrl = tab.url;
      
      // Clear data when navigating to a different URL
      if (changeInfo.status === 'loading' && currentUrl && lastUrl && currentUrl !== lastUrl) {
        tabCSPData.delete(tabId);
      }
      
      // Update the last URL
      if (currentUrl) {
        tabLastUrl.set(tabId, currentUrl);
      }
    });

    // Clean up URL tracking when tabs are closed
    browser.tabs.onRemoved.addListener((tabId) => {
      tabCSPData.delete(tabId);
      tabLastUrl.delete(tabId);
    });
  }
});
