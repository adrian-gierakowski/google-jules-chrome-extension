console.log('Google Jules Extension content script loaded.')

chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'copy_selection') {
    handleCopy()
  } else if (request.action === 'paste_memories') {
    handlePaste()
  } else if (request.action === 'delete_memories') {
    handleDeleteAll()
  }
})

function handleCopy() {
  const selection = window.getSelection().toString()

  if (selection) {
    copyToClipboard(selection, 'Selection')
  } else {
    // Try to find memories if no text is selected
    const memoryElements = document.querySelectorAll(
      '.memory-data-table tr.memory-row .memory-content',
    )

    if (memoryElements.length > 0) {
      const memories = Array.from(memoryElements).map(el => el.innerText.trim())
      const formattedContent = memories.join('\n---\n')
      copyToClipboard(formattedContent, `${memories.length} Memories`)
    } else {
      console.log('No selection or memories found.')
    }
  }
}

async function handlePaste() {
  try {
    const text = await navigator.clipboard.readText()
    if (!text) {
      console.log('Clipboard is empty.')
      return
    }

    const memories = text.split(/\n---\n/).map(m => m.trim()).filter(m =>
      m.length > 0
    )
    if (memories.length === 0) {
      console.log('No valid memories found in clipboard.')
      return
    }

    console.log(`Found ${memories.length} memories to paste.`)

    const repoInfo = getRepoInfoFromUrl()
    if (!repoInfo) {
      console.error('Could not determine repository info from URL.')
      return
    }

    const repoId = await getGitHubRepoId(repoInfo.owner, repoInfo.repo)
    if (!repoId) {
      console.error('Could not resolve GitHub Repository ID.')
      return
    }

    const wizData = getWizGlobalData()
    if (!wizData || !wizData.SNlM0e) {
      console.error('Could not find WIZ_global_data XSRF token.')
      return
    }

    const atToken = wizData.SNlM0e

    for (const memory of memories) {
      await addMemory(repoId, memory, atToken)
      // Small delay to be polite
      await new Promise(r => setTimeout(r, 500))
    }

    console.log('All memories processed.')
    alert(`Successfully pasted ${memories.length} memories!`)
    window.location.reload()
  } catch (err) {
    console.error('Error pasting memories:', err)
  }
}

async function handleDeleteAll() {
  console.log('handleDeleteAll hi')
  const rows = document.querySelectorAll('tr.memory-row')
  if (rows.length === 0) {
    alert('No memories found to delete.')
    return
  }

  const confirmDelete = confirm(
    `Are you sure you want to delete ALL ${rows.length} memories? This cannot be undone.`,
  )
  if (!confirmDelete) return

  console.log(`Starting deletion of ${rows.length} memories...`)

  // We need to re-query rows in the loop because the DOM changes
  // Actually, let's just keep querying the first 'more' button until none are left

  let attempts = 0
  const maxAttempts = rows.length * 2 // Safety break

  while (attempts < maxAttempts) {
    const menuTrigger = document.querySelector(
      'tr.memory-row .cdk-menu-trigger',
    )
    if (!menuTrigger) {
      console.log('No more memories found.')
      break
    }

    try {
      // 1. Open Menu
      menuTrigger.click()
      await sleep(500) // Increased wait for menu animation

      // 2. Find "Delete" option in the opened menu
      // The menu is usually appended to the body in a CDK overlay
      // Use a more generic selector to find the menu panel first if possible, or just search all items
      const menuItems = document.querySelectorAll(
        '.cdk-menu-item, button[role="menuitem"]',
      )
      let deleteBtn = null

      // Debug: Log found items
      // console.log("Menu items found:", Array.from(menuItems).map(i => i.innerText));

      for (const item of menuItems) {
        if (item.innerText.trim().toLowerCase().includes('delete')) {
          deleteBtn = item
          break
        }
      }

      if (deleteBtn) {
        deleteBtn.click()
        await sleep(300) // Wait for dialog animation

        // 3. Confirm Delete in Dialog
        // User provided: <button ... class="delete-button"> Delete </button>
        const confirmBtn = document.querySelector('button.delete-button')
        if (confirmBtn) {
          confirmBtn.click();
          console.log("Deleted a memory.");
          await sleep(2000); // Increased wait for list to refresh
        } else {
          console.error('Could not find confirmation delete button.')
          // Close menu/dialog if possible to avoid getting stuck?
          // Clicking body might help, or just break
          document.body.click()
          break
        }
      } else {
        console.error("Could not find Delete menu item. Visible items:", Array.from(menuItems).map(i => i.innerText));
        document.body.click(); // Close menu
        await sleep(300);
        // Don't break immediately, maybe try next row or retry?
        // If we break, we stop the whole process. Let's try to continue to the next iteration (which will pick the same row again)
        // creating an infinite loop if we don't handle it.
        // For safety, let's break for now.
        break;
      }
    } catch (e) {
      console.error('Error during deletion step:', e)
      break
    }

    attempts++
  }

  console.log('Deletion process complete.')
}

function copyToClipboard(text, type) {
  navigator
    .clipboard
    .writeText(text)
    .then(() => {
      console.log(`${type} copied to clipboard.`)
    })
    .catch(err => {
      console.error(`Failed to copy ${type}: `, err)
    })
}

function getRepoInfoFromUrl() {
  const match = window.location.pathname.match(
    /\/repo\/github\/([^\/]+)\/([^\/]+)/,
  )
  if (match) {
    return { owner: match[1], repo: match[2] }
  }
  return null
}

async function getGitHubRepoId(owner, repo) {
  try {
    const { githubToken } = await chrome.storage.sync.get({ githubToken: '' })

    const headers = {}
    if (githubToken) {
      headers['Authorization'] = `token ${githubToken}`
    }

    const response = await fetch(
      `https://api.github.com/repos/${owner}/${repo}`,
      {
        headers: headers,
      },
    )

    if (!response.ok) {
      throw new Error(`GitHub API error: ${response.status}`)
    }
    const data = await response.json()
    return data.id
  } catch (err) {
    console.error('Failed to fetch GitHub Repo ID:', err)
    return null
  }
}

function getWizGlobalData() {
  return retrieveWindowVariable('WIZ_global_data')
}

function retrieveWindowVariable(varName) {
  const html = document.documentElement.innerHTML
  const match = html.match(/"SNlM0e":"([^"]+)"/)
  if (match) {
    return { SNlM0e: match[1] }
  }
  return null
}

async function addMemory(repoId, text, atToken) {
  const rpcId = 'Jy0q0c'
  const url =
    `https://jules.google.com/_/Swebot/data/batchexecute?rpcids=${rpcId}&source-path=${
      encodeURIComponent(window.location.pathname)
    }&f.sid=-&bl=boq_labs-language-aida-swebot-uiserver_20260108.01_p0&hl=en&_reqid=31135981&rt=c`

  const innerPayload = JSON.stringify([`github/${repoId}`, [null, text]])
  const reqValue = JSON.stringify([[[rpcId, innerPayload, null, 'generic']]])

  const body = new URLSearchParams()
  body.append('f.req', reqValue)
  body.append('at', atToken)

  console.log(`Adding memory to repo ${repoId}: ${text.substring(0, 20)}...`)

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded;charset=UTF-8',
      },
      body: body,
    })

    if (!response.ok) {
      throw new Error(`Jules API error: ${response.status}`)
    }

    const responseText = await response.text()
    console.log('Memory added response:', responseText.substring(0, 50))
  } catch (err) {
    console.error('Failed to add memory:', err)
  }
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms))
}
