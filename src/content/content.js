console.log("Google Jules Extension content script loaded.");

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "copy_selection") {
    const selection = window.getSelection().toString();

    if (selection) {
      copyToClipboard(selection, "Selection");
    } else {
      // Try to find memories if no text is selected
      const memoryElements = document.querySelectorAll('.memory-data-table tr.memory-row .memory-content');
      
      if (memoryElements.length > 0) {
        const memories = Array.from(memoryElements).map(el => el.innerText.trim());
        const formattedContent = memories.join('\n\n---\n\n');
        copyToClipboard(formattedContent, `${memories.length} Memories`);
      } else {
        console.log("No selection or memories found.");
      }
    }
  }
});

function copyToClipboard(text, type) {
  navigator.clipboard.writeText(text)
    .then(() => {
      console.log(`${type} copied to clipboard.`);
    })
    .catch((err) => {
      console.error(`Failed to copy ${type}: `, err);
    });
}
