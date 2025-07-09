export default defineBackground({
  main() {
    // Store CSP data for each tab
    const tabCSPData = new Map<number, any>();

    // Listen for messages from content scripts
    browser.runtime.onMessage.addListener((message, sender) => {
      if (message.type === 'CSP_DATA' && sender.tab) {
        const tabId = sender.tab.id;
        if (tabId) {
          tabCSPData.set(tabId, message.data);
          
          // Send to devtools panel if it's open
          browser.runtime.sendMessage({
            type: 'CSP_DATA_UPDATE',
            tabId: tabId,
            data: message.data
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
  }
});
