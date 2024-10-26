import { useEffect, useState } from "react";
import browser from "webextension-polyfill";

import "./App.css";

function App() {
  const [messages, setMessages] = useState({});

  useEffect(() => {
    browser.runtime.onMessage.addListener((message, sender, sendResponse) => {
      setMessages(message);
    });
  }, []);
  return (
    <main>
      TODO make better
      <pre>{JSON.stringify(messages, null, 2)}</pre>
    </main>
  );
}

export default App;
