import browser from "webextension-polyfill";

console.log("Hello from the background script!");

// listen for web requests to get the CSP header
browser.webRequest.onHeadersReceived.addListener(
  (details) => {
    if (!details.responseHeaders) return;

    const cspHeader = details.responseHeaders.find(
      (header) => header.name.toLowerCase() === "content-security-policy"
    );

    if (cspHeader) {
      console.log("CSP Header:", cspHeader.value);
    }
  },
  { urls: ["<all_urls>"] },
  ["responseHeaders"]
);
