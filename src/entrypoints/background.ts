import type { CSPData } from "../constants";
import { EventType } from "../constants";

export default defineBackground({
	main() {
		// Store CSP data for each tab
		const tabCSPData = new Map<number, CSPData>();

		// Send CSP data to devtools if available
		function sendCSPData(tabId: number) {
			const cspData = tabCSPData.get(tabId);
			if (cspData) {
				browser.runtime.sendMessage({
					type: EventType.CSP_DATA_UPDATE,
					tabId: tabId,
					data: cspData,
				});
			}
		}

		// Capture CSP headers from HTTP requests
		browser.webRequest.onHeadersReceived.addListener(
			(details) => {
				if (details.tabId === -1 || details.type !== "main_frame") return undefined;

				const cspHeaders: string[] = [];
				// sort for detministic results
				details.responseHeaders?.sort();
				details.responseHeaders?.forEach((header) => {
					if (header.name.toLowerCase() === "content-security-policy" && header.value) {
						cspHeaders.push(header.value);
					}
				});

				if (cspHeaders.length > 0) {
					let cspData = tabCSPData.get(details.tabId);
					if (!cspData) {
						cspData = {
							url: details.url,
							headers: [],
							metaTags: [],
							timestamp: new Date().toISOString(),
						};
					}
					cspData.headers = cspHeaders;
					cspData.timestamp = new Date().toISOString();
					cspData.url = details.url;
					tabCSPData.set(details.tabId, cspData);

					sendCSPData(details.tabId);
				}

				return undefined;
			},
			{ urls: ["<all_urls>"] },
			["responseHeaders"],
		);

		// Listen for messages from content scripts (meta tags)
		browser.runtime.onMessage.addListener((message, sender) => {
			if (message.type === EventType.CONTENT_SCRIPT_CSP_DATA && sender.tab?.id) {
				const tabId = sender.tab.id;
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

				sendCSPData(tabId);
			}

			// Handle INIT message from devtools panel
			if (message.type === EventType.INIT && message.tabId) {
				sendCSPData(message.tabId);
			}
		});

		// Clean up data when tabs are closed
		browser.tabs.onRemoved.addListener((tabId) => {
			tabCSPData.delete(tabId);
		});
	},
});
