/** biome-ignore-all lint/security/noDangerouslySetInnerHtml: <explanation> */
/** biome-ignore-all lint/suspicious/noArrayIndexKey: <explanation> */
import React, { useState, useEffect, useCallback } from "react";
import { EventType } from "../../constants";

interface CSPData {
  url: string;
  headers: string[];
  metaTags: string[];
  timestamp: string;
}

interface CSPDirective {
  directive: string;
  values: string[];
}

interface CSPCardProps {
  title: string;
  icon: string;
  rules: string[];
  source: string;
}

const CSPCard: React.FC<CSPCardProps> = ({ title, icon, rules, source }) => {
  const parseCSPRule = (rule: string): CSPDirective[] => {
    const directives: CSPDirective[] = [];

    // Split by semicolon and trim whitespace
    const parts = rule
      .split(";")
      .map((part) => part.trim())
      .filter((part) => part.length > 0);

    parts.forEach((part) => {
      // Find the first space to separate directive from values
      const spaceIndex = part.indexOf(" ");
      if (spaceIndex > 0) {
        const directive = part.substring(0, spaceIndex).trim();
        const valuesString = part.substring(spaceIndex + 1).trim();
        const values = valuesString
          .split(" ")
          .filter((value) => value.length > 0);

        // Remove single quotes from values
        const cleanValues = values.map((value) => {
          // Remove leading and trailing single quotes
          if (value.startsWith("'") && value.endsWith("'")) {
            return value.slice(1, -1);
          }
          return value;
        });

        directives.push({
          directive,
          values: cleanValues,
        });
      }
    });

    return directives;
  };

  const highlightCSPDirectives = (directive: string): string => {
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

    let highlighted = directive;

    // Highlight directives
    directives.forEach((dir) => {
      const regex = new RegExp(`\\b${dir}\\b`, "gi");
      highlighted = highlighted.replace(
        regex,
        `<span class="csp-directive">${dir}</span>`
      );
    });

    return highlighted;
  };

  const highlightCSPValues = (value: string): string => {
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

    let highlighted = value;
    values.forEach((val) => {
      const regex = new RegExp(`\\b${val.replace("-", "\\-")}\\b`, "gi");
      highlighted = highlighted.replace(
        regex,
        `<span class="csp-value">${val}</span>`
      );
    });

    return highlighted;
  };

  return (
    <div className="csp-card">
      <div className="csp-card-header">
        <div className="csp-card-title">
          <span className="csp-card-icon">{icon}</span>
          {title}
        </div>
        <span className="csp-card-count">{rules.length}</span>
      </div>
      <div className="csp-card-content">
        {rules.map((rule, ruleIndex) => {
          const parsedDirectives = parseCSPRule(rule);

          return (
            <div key={`rule-${ruleIndex}`} className="csp-rule-container">
              <table className="csp-table">
                <thead>
                  <tr>
                    <th>Directive</th>
                    <th>Values</th>
                  </tr>
                </thead>
                <tbody>
                  {parsedDirectives.map((directive, index) => (
                    <tr key={`${ruleIndex}-${index}`}>
                      <td className="directive-name">
                        <div
                          dangerouslySetInnerHTML={{
                            __html: highlightCSPDirectives(directive.directive),
                          }}
                        />
                      </td>
                      <td className="directive-values">
                        {directive.values.map((value, valueIndex) => (
                          <span key={valueIndex} className="csp-value-item">
                            <span
                              dangerouslySetInnerHTML={{
                                __html: highlightCSPValues(value),
                              }}
                            />
                          </span>
                        ))}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export const CSPDevToolsPanel: React.FC = () => {
  const [status, setStatus] = useState<string>("Initializing...");
  const [cspData, setCspData] = useState<CSPData | null>(null);
  const [currentTabId, setCurrentTabId] = useState<number | null>(null);

  useEffect(() => {
    // Set up message listener first, before any async operations
    const messageListener = (message: any) => {
      if (
        message.type === EventType.CSP_DATA_UPDATE &&
        message.tabId === currentTabId
      ) {
        setCspData(message.data);
        setStatus("CSP data loaded");
      }
    };

    browser.runtime.onMessage.addListener(messageListener);

    const init = async () => {
      setStatus("Initializing...");

      // Get the current tab ID
      const tabs = await browser.tabs.query({
        active: true,
        currentWindow: true,
      });

      if (tabs[0]?.id) {
        const tabId = tabs[0].id;
        setCurrentTabId(tabId);

        // Send INIT message to get any existing CSP data
        try {
          await browser.runtime.sendMessage({
            type: EventType.INIT,
            tabId: tabId,
          });
        } catch (error) {
          console.error("Error sending INIT message:", error);
        }
      } else {
        setStatus("No active tab found");
      }
    };

    init();

    return () => {
      browser.runtime.onMessage.removeListener(messageListener);
    };
  }, [currentTabId]);

  if (!cspData) {
    return (
      <div id="app">
        {status}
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

  // Extract origin from URL
  const getOrigin = (url: string) => {
    try {
      const urlObj = new URL(url);
      return urlObj.origin;
    } catch {
      return url;
    }
  };

  return (
    <div id="app">
      {status}
      <main className="main">
        <div className="csp-container">
          {/* Origin Info */}
          <div className="origin-info">
            <span className="origin-label">Origin:</span>
            <span className="origin-url">{getOrigin(cspData.url)}</span>
          </div>

          {/* Headers section */}
          {cspData.headers.length > 0 && (
            <CSPCard
              title="HTTP Headers"
              icon="🌐"
              rules={cspData.headers}
              source="header"
            />
          )}

          {/* Meta tags section */}
          {cspData.metaTags.length > 0 && (
            <CSPCard
              title="Meta Tags"
              icon="🏷️"
              rules={cspData.metaTags}
              source="meta"
            />
          )}
        </div>
      </main>
    </div>
  );
};

export default CSPDevToolsPanel;
