console.log("Google Jules Extension background worker loaded.");

chrome.commands.onCommand.addListener((command) => {
  if (command === "copy-memories") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs.length > 0) {
        chrome.tabs.sendMessage(tabs[0].id, { action: "copy_selection" });
      }
    });
  } else if (command === "paste-memories") {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      if (tabs.length > 0) {
        chrome.tabs.sendMessage(tabs[0].id, { action: "paste_memories" });
      }
    });
  }
});