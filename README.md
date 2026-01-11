# Google Jules Chrome Extension

This Chrome extension enhances the user experience of [jules.google.com](https://jules.google.com).

## Development Setup

1. Open Google Chrome.
2. Navigate to `chrome://extensions/`.
3. Enable "Developer mode" by toggling the switch in the top right corner.
4. Click the "Load unpacked" button in the top left corner.
5. Select the root directory of this repository (where `manifest.json` is located).
6. The extension should now be visible in your list of extensions.

## Configuration (Private Repositories)

If you are using this extension with **private GitHub repositories**, you must provide a GitHub Personal Access Token (PAT).

1.  Right-click the extension icon in Chrome and select **Options**.
2.  Enter your GitHub PAT (classic token with `repo` scope is sufficient).
3.  Click **Save**.

## Features

- **Smart Copy (Ctrl+M / Command+M):**
  - Copies selected text to the clipboard.
  - If no text is selected, it detects if you are on a Jules memory page and copies all memories, separated by `---`.

- **Smart Paste (Alt+M):**
  - Reads memories from your clipboard (separated by `---`).
  - Automatically fetches the correct Repository ID from GitHub.
  - Adds each memory to the current Jules repository.
  - Reloads the page upon completion.

- **Delete All Memories (Ctrl+B):**
  - **WARNING:** Deletes ALL memories in the current repository.
  - Asks for confirmation before starting.
  - Automates the UI to delete memories one by one (a bit slow but does the job).

## Roadmap

- [x] Keyboard shortcut to copy all agent memories from a given repository into the clipboard.

