import type { CSPData } from "../constants";
import { EventType } from "../constants";
import pino from "pino";

const logger = pino({
});

export default defineBackground({
	main() {
		logger.info("Background script started");

		// Store CSP data for each tab
		const tabCSPData = new Map<number, CSPData>();
		// Track current URL for each tab to prevent race conditions
		const tabCurrentUrl = new Map<number, string>();

		// Send CSP data to devtools if available
		function sendCSPData(tabId: number) {
			const cspData = tabCSPData.get(tabId);
			if (cspData) {
				logger.info("Sending CSP data to devtools", { tabId, url: cspData.url });
				browser.runtime.sendMessage({
					type: EventType.CSP_DATA_UPDATE,
					tabId: tabId,
					data: cspData,
				});
			} else {
				logger.debug("No CSP data available to send", { tabId });
			}
		}

		// Update CSP data safely, only if URL matches current tab URL
		function updateCSPData(tabId: number, url: string, updateFn: (cspData: CSPData) => void) {
			const currentUrl = tabCurrentUrl.get(tabId);
			logger.debug("Attempting to update CSP data", { tabId, url, currentUrl });
			
			// if (currentUrl && currentUrl !== url) {
			// }

			let cspData = tabCSPData.get(tabId);
			const isNew = !cspData;
			if (!cspData) {
				logger.info("Creating new CSP data entry", { tabId, url });
				cspData = {
					url: url,
					headers: [],
					metaTags: [],
					timestamp: new Date().toISOString(),
				};
			} else {
				logger.debug("Updating existing CSP data", { tabId, url });
			}
			
			updateFn(cspData);
			cspData.timestamp = new Date().toISOString();
			cspData.url = url;
			tabCSPData.set(tabId, cspData);

			logger.info("CSP data updated", { 
				tabId, 
				url, 
				isNew, 
				headersCount: cspData.headers.length,
				metaTagsCount: cspData.metaTags.length 
			}, "CSP data updated");

			sendCSPData(tabId);
		}

		// Capture CSP headers from HTTP requests
		browser.webRequest.onHeadersReceived.addListener(
			(details) => {
				if (details.tabId === -1 || details.type !== "main_frame") {
					logger.debug("Skipping non-main-frame request", { tabId: details.tabId, type: details.type });
					return undefined;
				}

				logger.debug("Processing headers received", { tabId: details.tabId, url: details.url });

				const cspHeaders: string[] = [];
				// sort for deterministic results
				details.responseHeaders?.sort();
				details.responseHeaders?.forEach((header) => {
					if (header.name.toLowerCase() === "content-security-policy" && header.value) {
						cspHeaders.push(header.value);
						logger.debug("Found CSP header", { tabId: details.tabId, header: header.value });
					}
				});

				if (cspHeaders.length > 0) {
					logger.info("Processing CSP headers", { tabId: details.tabId, url: details.url, headersCount: cspHeaders.length });
					updateCSPData(details.tabId, details.url, (cspData) => {
						cspData.headers = cspHeaders;
					});
				} else {
					logger.debug("No CSP headers found", { tabId: details.tabId, url: details.url });
				}

				return undefined;
			},
			{ urls: ["<all_urls>"] },
			["responseHeaders"],
		);

		// Listen for messages from content scripts (meta tags)
		browser.runtime.onMessage.addListener((message, sender) => {
			logger.debug("Received message", { messageType: message.type, senderTabId: sender.tab?.id });

			if (message.type === EventType.CONTENT_SCRIPT_CSP_DATA && sender.tab?.id) {
				const tabId = sender.tab.id;
				logger.info("Processing meta tags from content script", { tabId, url: message.data.url, metaTagsCount: message.data.metaTags.length });
				updateCSPData(tabId, message.data.url, (cspData) => {
					cspData.metaTags = message.data.metaTags;
				});
			}

			// Handle INIT message from devtools panel
			if (message.type === EventType.INIT && message.tabId) {
				logger.info("Devtools panel requesting CSP data", { tabId: message.tabId });
				sendCSPData(message.tabId);
			}
		});

		// Clean up data when tabs are closed
		browser.tabs.onRemoved.addListener((tabId) => {
			logger.info("Tab closed, cleaning up CSP data", { tabId });
			tabCSPData.delete(tabId);
			tabCurrentUrl.delete(tabId);
		});

		// Clear CSP data when tabs navigate to new URLs
		browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
			if (changeInfo.url) {
				logger.info("Tab navigated, clearing CSP data", { tabId, newUrl: changeInfo.url });
				tabCSPData.delete(tabId);
				tabCurrentUrl.set(tabId, changeInfo.url);
			}
		});
	},
});
