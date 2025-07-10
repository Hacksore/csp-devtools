import type { CSPData } from "../constants";
import { EventType } from "../constants";

export default defineBackground({
	main() {
		// Store CSP data for each tab
		const tabCSPData = new Map<number, CSPData>();

		// Track the last URL for each tab to detect navigation
		const tabLastUrl = new Map<number, string>();

		// Helper to update and send CSP data if available
		function trySendCSP(tabId: number) {
			const cspData = tabCSPData.get(tabId);
			if (!cspData) return;
			// Send CSP data if available for the current URL
			console.log("sending csp data", cspData);
			browser.runtime.sendMessage({
				type: EventType.CSP_DATA_UPDATE,
				tabId: tabId,
				data: cspData,
			});
		}

		// Capture CSP headers from HTTP requests
		browser.webRequest.onHeadersReceived.addListener(
			(details) => {
				const tabId = details.tabId;
				if (tabId === -1) return undefined; // Skip non-tab requests
				if (details.type !== "main_frame") return undefined;

				// Verify we're capturing headers for the correct URL by checking against tab URL
				browser.tabs
					.get(tabId)
					.then((tab) => {
						if (!tab.url) return;
						// Only capture CSP headers if the request URL matches the tab's current URL
						// This ensures we're getting headers for the main document, not sub-resources
						if (details.url !== tab.url) {
							return;
						}

						const cspHeaders: string[] = [];
						details.responseHeaders?.forEach((header) => {
							const name = header.name.toLowerCase();
							console.log("header", name, header.value);
							if (name === "content-security-policy") {
								if (header.value) {
									cspHeaders.push(header.value);
								}
							}
						});

						console.log("cspHeaders", cspHeaders, tab.url);

						if (cspHeaders.length > 0) {
							let cspData = tabCSPData.get(tabId);
							if (!cspData) {
								cspData = {
									url: details.url,
									headers: [],
									metaTags: [],
									timestamp: new Date().toISOString(),
								};
							}
							cspHeaders.forEach((header) => {
								if (!cspData.headers.includes(header)) {
									cspData.headers.push(header);
								}
							});
							cspData.timestamp = new Date().toISOString();
							cspData.url = details.url;
							tabCSPData.set(tabId, cspData);

							trySendCSP(tabId);
						}
					})
					.catch((error) => {
						console.error("Error getting tab info:", error);
					});

				return undefined;
			},
			{ urls: ["<all_urls>"] },
			["responseHeaders"],
		);

		// Listen for messages from content scripts (meta tags)
		browser.runtime.onMessage.addListener((message, sender) => {
			console.log("message", message);
			if (message.type === EventType.CONTENT_SCRIPT_CSP_DATA && sender.tab) {
				const tabId = sender.tab.id;
				if (tabId) {
					let cspData = tabCSPData.get(tabId);
					if (!cspData) {
						cspData = {
							url: message.data.url,
							headers: [],
							metaTags: [],
							timestamp: new Date().toISOString(),
						};
					}
					cspData.metaTags = message.data.metaTags;
					cspData.timestamp = new Date().toISOString();
					cspData.url = message.data.url;
					tabCSPData.set(tabId, cspData);

					trySendCSP(tabId);
				}
			}

			// Handle INIT message from devtools panel
			if (message.type === EventType.INIT && sender.tab) {
				const tabId = message.tabId;
				trySendCSP(tabId);
			}
		});

		// Clean up data when tabs are closed
		browser.tabs.onRemoved.addListener((tabId) => {
			tabCSPData.delete(tabId);
			tabLastUrl.delete(tabId);
		});

		// Clear CSP data when tabs are updated (navigated)
		browser.tabs.onUpdated.addListener((tabId, changeInfo) => {
			if (changeInfo.url) {
				const lastUrl = tabLastUrl.get(tabId);
				if (lastUrl && changeInfo.url !== lastUrl) {
					tabCSPData.delete(tabId);
				}
				tabLastUrl.set(tabId, changeInfo.url);
			}
		});
	},
});
