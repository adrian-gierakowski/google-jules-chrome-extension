console.log("Google Jules Extension content script loaded.");

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "copy_selection") {
    const selection = window.getSelection().toString();
    if (selection) {
      navigator.clipboard.writeText(selection)
        .then(() => {
          console.log("Selection copied to clipboard:", selection);
        })
        .catch((err) => {
          console.error("Failed to copy text: ", err);
        });
    } else {
      console.log("No text selected.");
    }
  }
});