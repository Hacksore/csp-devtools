export default defineContentScript({
  matches: ['<all_urls>'],
  main() {
    console.log('CSP DevTools: Content script loaded');
    
    // Function to extract CSP from headers and meta tags
    function extractCSP() {
      const cspData = {
        url: window.location.href,
        headers: [] as string[],
        metaTags: [] as string[],
        timestamp: new Date().toISOString()
      };

      // Extract CSP from meta tags
      const metaTags = document.querySelectorAll('meta[http-equiv="Content-Security-Policy"]');
      metaTags.forEach((meta, index) => {
        const content = meta.getAttribute('content');
        if (content) {
          cspData.metaTags.push(content);
        }
      });

      // Also check for meta tags with name="csp"
      const cspMetaTags = document.querySelectorAll('meta[name="csp"]');
      cspMetaTags.forEach((meta) => {
        const content = meta.getAttribute('content');
        if (content) {
          cspData.metaTags.push(content);
        }
      });

      // Note: HTTP headers are not accessible from content scripts
      // CSP headers would need to be captured by the background script
      // but the webRequest API is not available in this environment

      // Also check for any script tags with CSP data
      const scriptTags = document.querySelectorAll('script[data-csp]');
      scriptTags.forEach((script) => {
        const csp = script.getAttribute('data-csp');
        if (csp) {
          cspData.metaTags.push(csp);
        }
      });

      // Send CSP data to background script
      browser.runtime.sendMessage({
        type: 'CSP_DATA',
        data: cspData
      }).catch(err => {
        console.log('CSP DevTools: Could not send message to background script:', err);
      });

      return cspData;
    }

    // Extract CSP when page loads
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', extractCSP);
    } else {
      extractCSP();
    }

    // Also listen for dynamic CSP changes (though rare)
    const observer = new MutationObserver((mutations) => {
      mutations.forEach((mutation) => {
        if (mutation.type === 'childList') {
          mutation.addedNodes.forEach((node) => {
            if (node.nodeType === Node.ELEMENT_NODE) {
              const element = node as Element;
              if (element.tagName === 'META' && 
                  (element.getAttribute('http-equiv') === 'Content-Security-Policy' ||
                   element.getAttribute('name') === 'csp')) {
                extractCSP();
              }
            }
          });
        }
      });
    });

    observer.observe(document.head, {
      childList: true,
      subtree: true
    });

    // Re-extract CSP when the page changes (for SPAs)
    let currentUrl = window.location.href;
    const urlObserver = new MutationObserver(() => {
      if (window.location.href !== currentUrl) {
        currentUrl = window.location.href;
        setTimeout(extractCSP, 100); // Small delay to ensure new content is loaded
      }
    });

    urlObserver.observe(document.body, {
      childList: true,
      subtree: true
    });
  },
});
