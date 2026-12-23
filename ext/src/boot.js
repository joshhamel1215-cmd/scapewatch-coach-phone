// 2.2: asks the background page to start the Coach on this tab (newest downloaded version, or the one in this folder).
chrome.runtime.sendMessage({ type: 'swc-boot' }, () => void chrome.runtime.lastError);
