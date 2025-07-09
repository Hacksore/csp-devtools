browser.devtools.panels.create(
  "CSP DevTools",
  "icon/128.png",
  "devtools-panel.html",
  (panel) => {
    console.log('CSP DevTools panel created');
  }
);

browser.devtools.panels.elements.createSidebarPane("Example Pane", (pane) => {
  pane.setPage("devtools-pane.html");
});
