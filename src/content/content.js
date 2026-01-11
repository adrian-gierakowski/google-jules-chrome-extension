console.log("Google Jules Extension content script loaded.");

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === "copy_selection") {
    handleCopy();
  } else if (request.action === "paste_memories") {
    handlePaste();
  }
});

function handleCopy() {
  const selection = window.getSelection().toString();

  if (selection) {
    copyToClipboard(selection, "Selection");
  } else {
    // Try to find memories if no text is selected
    const memoryElements = document.querySelectorAll('.memory-data-table tr.memory-row .memory-content');
    
    if (memoryElements.length > 0) {
      const memories = Array.from(memoryElements).map(el => el.innerText.trim());
      const formattedContent = memories.join('\n---\n');
      copyToClipboard(formattedContent, `${memories.length} Memories`);
    } else {
      console.log("No selection or memories found.");
    }
  }
}

async function handlePaste() {
  try {
    const text = await navigator.clipboard.readText();
    if (!text) {
      console.log("Clipboard is empty.");
      return;
    }

    const memories = text.split(/\n---\n/).map(m => m.trim()).filter(m => m.length > 0);
    if (memories.length === 0) {
      console.log("No valid memories found in clipboard.");
      return;
    }

    console.log(`Found ${memories.length} memories to paste.`);

    const repoInfo = getRepoInfoFromUrl();
    if (!repoInfo) {
      console.error("Could not determine repository info from URL.");
      return;
    }

    const repoId = await getGitHubRepoId(repoInfo.owner, repoInfo.repo);
    if (!repoId) {
      console.error("Could not resolve GitHub Repository ID.");
      return;
    }

    const wizData = getWizGlobalData();
    if (!wizData || !wizData.SNlM0e) {
      console.error("Could not find WIZ_global_data XSRF token.");
      return;
    }

    const atToken = wizData.SNlM0e;

    for (const memory of memories) {
      await addMemory(repoId, memory, atToken);
      // Small delay to be polite
      await new Promise(r => setTimeout(r, 500));
    }

    console.log("All memories processed.");
    alert(`Successfully pasted ${memories.length} memories!`);
    window.location.reload(); 

  } catch (err) {
    console.error("Error pasting memories:", err);
  }
}

function copyToClipboard(text, type) {
  navigator.clipboard.writeText(text)
    .then(() => {
      console.log(`${type} copied to clipboard.`);
    })
    .catch((err) => {
      console.error(`Failed to copy ${type}: `, err);
    });
}

function getRepoInfoFromUrl() {
  // Expected format: https://jules.google.com/repo/github/OWNER/REPO/...
  const match = window.location.pathname.match(/\/repo\/github\/([^\/]+)\/([^\/]+)/);
  if (match) {
    return { owner: match[1], repo: match[2] };
  }
  return null;
}

async function getGitHubRepoId(owner, repo) {
  try {
    const { githubToken } = await chrome.storage.sync.get({ githubToken: '' });
    
    const headers = {};
    if (githubToken) {
      headers['Authorization'] = `token ${githubToken}`;
    }

    const response = await fetch(`https://api.github.com/repos/${owner}/${repo}`, {
      headers: headers
    });

    if (!response.ok) {
      throw new Error(`GitHub API error: ${response.status}`);
    }
    const data = await response.json();
    return data.id;
  } catch (err) {
    console.error("Failed to fetch GitHub Repo ID:", err);
    return null;
  }
}

function getWizGlobalData() {
    // Access the global variable injected by Google
    // We need to access it from the page context, but content scripts live in an isolated world.
    // However, for simple object properties, sometimes we can grab it if it's in the DOM.
    // Actually, accessing window variables is tricky from content scripts.
    // A better way is to inject a script to retrieve it or regex the page source.
    
    // Strategy: Regex the page source for the init block since we can't easily access window.WIZ_global_data directly
    // WIZ_global_data is usually defined in a script tag like: window.WIZ_global_data = { ... };
    
    // BUT, the user said they found it in the console. 
    // Let's try to inject a tiny script to get it.
    return retrieveWindowVariable('WIZ_global_data');
}

// Helper to get variables from the page's execution context
function retrieveWindowVariable(varName) {
    // This is a synchronous hack, but since we can't really do sync injection easily, 
    // we might need to parse the document.scripts. 
    
    // Let's try parsing the script tags first, it's safer.
    const scripts = document.querySelectorAll('script');
    for (const script of scripts) {
        if (script.textContent.includes(`window.${varName}`)) {
            // Very naive parsing, but might work for simple JSON
            // Google usually puts it like: window.WIZ_global_data = {'...'}
            // It's often minified.
            
            // Alternative: use the token found by the user directly if it's stable? No, it has a timestamp.
        }
    }
    
    // Fallback: Use the specific regex for the SNlM0e token which usually looks like "ABlf..."
    // "SNlM0e":"ABlfA_..."
    const html = document.documentElement.innerHTML;
    const match = html.match(/"SNlM0e":"([^"]+)"/);
    if (match) {
        return { SNlM0e: match[1] };
    }
    return null;
}

async function addMemory(repoId, text, atToken) {
  const rpcId = "Jy0q0c";
  const url = `https://jules.google.com/_/Swebot/data/batchexecute?rpcids=${rpcId}&source-path=${encodeURIComponent(window.location.pathname)}&f.sid=-&bl=boq_labs-language-aida-swebot-uiserver_20260108.01_p0&hl=en&_reqid=31135981&rt=c`;

  // Construct the nested array structure
  // f.req=[["Jy0q0c","[\"github/REPO_ID\",[null,\"MEMORY_TEXT\"]]"]]
  const innerPayload = JSON.stringify([`github/${repoId}`, [null, text]]);
  const reqValue = JSON.stringify([[ [rpcId, innerPayload, null, "generic"] ]]);

  const body = new URLSearchParams();
  body.append("f.req", reqValue);
  body.append("at", atToken);

  console.log(`Adding memory to repo ${repoId}: ${text.substring(0, 20)}...`);

  try {
    const response = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/x-www-form-urlencoded;charset=UTF-8",
        // 'x-client-data' is usually optional or added by Chrome automatically
      },
      body: body
    });

    if (!response.ok) {
      throw new Error(`Jules API error: ${response.status}`);
    }
    
    const responseText = await response.text();
    console.log("Memory added response:", responseText.substring(0, 50));
    
  } catch (err) {
    console.error("Failed to add memory:", err);
  }
}