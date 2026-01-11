// Save options to chrome.storage
const saveOptions = () => {
  const token = document.getElementById('githubToken').value;
  chrome.storage.sync.set(
    { githubToken: token },
    () => {
      const status = document.getElementById('status');
      status.textContent = 'Options saved.';
      setTimeout(() => {
        status.textContent = '';
      }, 2000);
    }
  );
};

// Restores select box and checkbox state using the preferences
// stored in chrome.storage.
const restoreOptions = () => {
  chrome.storage.sync.get(
    { githubToken: '' },
    (items) => {
      document.getElementById('githubToken').value = items.githubToken;
    }
  );
};

document.addEventListener('DOMContentLoaded', restoreOptions);
document.getElementById('save').addEventListener('click', saveOptions);
