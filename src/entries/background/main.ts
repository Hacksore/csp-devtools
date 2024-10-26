import browser, { webRequest } from "webextension-polyfill";

console.log("Hello from the background script!");

let currentPage: string | undefined;
let currentPageCSP: string | undefined;

// how do you tell when the page is done loading in the service worker?
browser.webNavigation.onCompleted.addListener((details) => {
  if (details.frameId !== 0) return; // Only listen to the main frame
  console.log("Page loaded:", details.url);
  currentPage = details.url;

  // send this to a another script via browser.runtime.sendMessage
  browser.runtime.sendMessage({
    currentPage,
    csp: currentPageCSP,
  });
});

browser.webNavigation.onBeforeNavigate.addListener((details) => {
  // clear the webRequests array when navigating to a new page
  // currentPageCSP = undefined;
  // currentPage = undefined;
})

// listen for web requests to get the CSP header
browser.webRequest.onHeadersReceived.addListener(
  (details) => {
    if (!details.responseHeaders) return;
    if (details.url !== currentPage) return;

    const cspHeader = details.responseHeaders.find(
      (header) => header.name.toLowerCase() === "content-security-policy"
    );

    if (cspHeader) {
      console.log("CSP Header:", cspHeader.value);

      currentPageCSP = cspHeader.value;
    }
  },
  { urls: ["<all_urls>"] },
  ["responseHeaders"]
);
