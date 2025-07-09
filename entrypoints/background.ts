export default defineBackground({
	main() {
		// Store CSP data for each tab
		const tabCSPData = new Map<number, any>();

		// Track the last URL for each tab to detect navigation
		const tabLastUrl = new Map<number, string>();

		// Helper to update and send CSP data if available
		function maybeSendCSP(tabId: number, url: string) {
			const cspData = tabCSPData.get(tabId);
			if (!cspData) return;
			// Send CSP data if available for the current URL
			if (cspData.url === url) {
				console.log("sending csp data", cspData);
				browser.runtime
					.sendMessage({
						type: "CSP_DATA_UPDATE",
						tabId: tabId,
						data: cspData,
					})
					.catch(() => {
						// Devtools panel might not be open, that's okay
					});
			}
		}

		// Capture CSP headers from HTTP requests
		browser.webRequest.onHeadersReceived.addListener(
			(details) => {
				const tabId = details.tabId;
				if (tabId === -1) return undefined; // Skip non-tab requests
				if (details.type !== "main_frame") return undefined;

				const cspHeaders: string[] = [];
				details.responseHeaders?.forEach((header) => {
					const name = header.name.toLowerCase();
					if (name === "content-security-policy") {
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

					// Send CSP data if devtools panel is open
					maybeSendCSP(tabId, details.url);
				}
				return undefined;
			},
			{ urls: ["<all_urls>"] },
			["responseHeaders"],
		);

		// Listen for messages from content scripts (meta tags)
		browser.runtime.onMessage.addListener((message, sender) => {
			if (message.type === "CSP_DATA" && sender.tab) {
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

					// Send to devtools panel if it's open
					browser.runtime
						.sendMessage({
							type: "CSP_DATA_UPDATE",
							tabId: tabId,
							data: cspData,
						})
						.catch(() => {
							// Devtools panel might not be open, that's okay
						});
				}
			}
		});

		// Listen for devtools panel requests
		browser.runtime.onMessage.addListener((message, sender) => {
			if (message.type === "GET_CSP_DATA" && sender.tab) {
				const tabId = message.tabId;
				const data = tabCSPData.get(tabId);
				return Promise.resolve({ data });
			}

			// Handle INIT message from devtools panel
			if (message.type === "INIT" && sender.tab) {
				const tabId = message.tabId;
				const data = tabCSPData.get(tabId);
				if (data) {
					// Send all CSP data for the current tab
					browser.runtime.sendMessage({
						type: "CSP_DATA_UPDATE",
						tabId: tabId,
						data: data,
					});
				}
				return Promise.resolve({ success: true });
			}
		});

		// Clean up data when tabs are closed
		browser.tabs.onRemoved.addListener((tabId) => {
			tabCSPData.delete(tabId);
			tabLastUrl.delete(tabId);
		});

		// Clear CSP data when tabs are updated (navigated)
		browser.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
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
