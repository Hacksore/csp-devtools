var _browser;
if (chrome) {
  _browser = chrome;
} else {
  _browser = browser;
}
_browser.devtools.panels.create(
  "CSP Devtools", // title
  "images/icon-16.png", // icon
  "src/entries/devtools/index.html" // content
);
