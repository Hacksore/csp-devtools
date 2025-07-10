export const EventType = {
	CSP_DATA_UPDATE: "CSP_DATA_UPDATE",
	CONTENT_SCRIPT_CSP_DATA: "CONTENT_SCRIPT_CSP_DATA",
	INIT: "INIT",
};
export type CSPData = {
  url: string;
  headers: string[];
  metaTags: string[];
  timestamp: string;
}