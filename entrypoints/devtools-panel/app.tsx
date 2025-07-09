import React, { useState, useEffect, useCallback } from "react";

interface CSPData {
	url: string;
	headers: string[];
	metaTags: string[];
	timestamp: string;
}

export const CSPDevToolsPanel: React.FC = () => {
	const [status, setStatus] = useState<string>("Initializing...");
	const [cspData, setCspData] = useState<CSPData | null>(null);
	const [currentTabId, setCurrentTabId] = useState<number | null>(null);

	const loadCSPData = useCallback(async (tabId: number) => {
		try {
			setStatus("Loading CSP data...");

			const response = await browser.runtime.sendMessage({
				type: "GET_CSP_DATA",
				tabId: tabId,
			});

			if (response?.data) {
				setCspData(response.data);
				setStatus("CSP data loaded");
			} else {
				setCspData(null);
				setStatus("No CSP data found");
			}
		} catch (error) {
			console.error("Error loading CSP data:", error);
			setStatus("Error loading data");
		}
	}, []);

	useEffect(() => {
		const init = async () => {
			setStatus("Initializing...");

			// Get the current tab ID
			const tabs = await browser.tabs.query({
				active: true,
				currentWindow: true,
			});
			if (tabs[0]?.id) {
				setCurrentTabId(tabs[0].id);
				loadCSPData(tabs[0].id);
			} else {
				setStatus("No active tab found");
			}
		};

		init();

		// Listen for CSP data updates
		const messageListener = (message: any) => {
			if (
				message.type === "CSP_DATA_UPDATE" &&
				message.tabId === currentTabId
			) {
				setCspData(message.data);
				setStatus("CSP data loaded");
			}
		};

		browser.runtime.onMessage.addListener(messageListener);

		return () => {
			browser.runtime.onMessage.removeListener(messageListener);
		};
	}, [currentTabId, loadCSPData]);

	const highlightCSPDirectives = (rule: string): string => {
		// Common CSP directives
		const directives = [
			"default-src",
			"script-src",
			"style-src",
			"img-src",
			"font-src",
			"connect-src",
			"media-src",
			"object-src",
			"frame-src",
			"worker-src",
			"child-src",
			"manifest-src",
			"base-uri",
			"form-action",
			"frame-ancestors",
			"upgrade-insecure-requests",
			"block-all-mixed-content",
			"require-trusted-types-for",
			"sandbox",
			"report-uri",
			"report-to",
			"require-sri-for",
			"trusted-types",
		];

		let highlighted = rule;

		// Highlight directives
		directives.forEach((directive) => {
			const regex = new RegExp(`\\b${directive}\\b`, "gi");
			highlighted = highlighted.replace(
				regex,
				`<span class="csp-directive">${directive}</span>`,
			);
		});

		// Highlight common values
		const values = [
			"self",
			"unsafe-inline",
			"unsafe-eval",
			"none",
			"strict-dynamic",
			"nonce-",
			"sha256-",
			"sha384-",
			"sha512-",
		];
		values.forEach((value) => {
			const regex = new RegExp(`\\b${value.replace("-", "\\-")}\\b`, "gi");
			highlighted = highlighted.replace(
				regex,
				`<span class="csp-value">${value}</span>`,
			);
		});

		return highlighted;
	};

	const createCSPRule = (rule: string, source: string, index: number) => (
		<div key={`${source}-${index}`} className="csp-rule">
			<div className="csp-rule-header">
				<span className="csp-rule-type">{source.toUpperCase()}</span>
				<span className="csp-rule-source">Rule {index}</span>
			</div>
			<div
				className="csp-rule-content"
				dangerouslySetInnerHTML={{ __html: highlightCSPDirectives(rule) }}
			/>
		</div>
	);

	const addCSPSection = (
		title: string,
		icon: string,
		rules: string[],
		source: string,
	) => (
		<div key={source} className="csp-section">
			<div className="csp-section-header">
				<div className="csp-section-title">
					<span className="csp-section-icon">{icon}</span>
					{title}
				</div>
				<span className="csp-section-count">{rules.length}</span>
			</div>
			<div className="csp-content">
				{rules.map((rule, index) => createCSPRule(rule, source, index + 1))}
			</div>
		</div>
	);

	if (!cspData) {
		return (
			<div id="app">
				<header className="header">
					<h1>CSP DevTools</h1>
					<div className="status">{status}</div>
				</header>

				<main className="main">
					<div className="csp-container">
						<div className="no-data">
							<div className="no-data-icon">🔒</div>
							<h3>No CSP Data Found</h3>
							<p>
								Navigate to a page with Content Security Policy headers or meta
								tags to see CSP rules here.
							</p>
						</div>
					</div>
				</main>
			</div>
		);
	}

	return (
		<div id="app">
			<header className="header">
				<h1>CSP DevTools</h1>
				<div className="status">{status}</div>
			</header>

			<main className="main">
				<div className="csp-container">
					{/* URL Info */}
					<div className="url-info">
						<h4>Current Page</h4>
						<p>{cspData.url}</p>
					</div>

					{/* Headers section */}
					{cspData.headers.length > 0 &&
						addCSPSection("HTTP Headers", "🌐", cspData.headers, "header")}

					{/* Meta tags section */}
					{cspData.metaTags.length > 0 &&
						addCSPSection("Meta Tags", "🏷️", cspData.metaTags, "meta")}

					{/* Timestamp */}
					<div className="timestamp">
						Last updated: {new Date(cspData.timestamp).toLocaleString()}
					</div>
				</div>
			</main>
		</div>
	);
};

export default CSPDevToolsPanel;
