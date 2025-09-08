document.addEventListener('DOMContentLoaded', function() {
  const statusDiv = document.getElementById('status');
  const syncButton = document.getElementById('syncNow');
  const testButton = document.getElementById('testConnection');
  
  // Check status on popup open
  checkStatus();
  
  syncButton.addEventListener('click', function() {
    statusDiv.textContent = 'Syncing cookies...';
    statusDiv.className = 'status';
    
    chrome.runtime.sendMessage({ action: "syncCookies" }, function(response) {
      if (response?.success) {
        statusDiv.textContent = '✅ Cookies synced successfully!';
        statusDiv.className = 'status success';
      } else {
        statusDiv.textContent = '❌ Failed to sync cookies';
        statusDiv.className = 'status error';
      }
    });
  });
  
  testButton.addEventListener('click', function() {
    chrome.storage.local.get(['adminPanelUrl'], function(result) {
      if (result.adminPanelUrl) {
        statusDiv.textContent = `✅ Connected to: ${result.adminPanelUrl}`;
        statusDiv.className = 'status success';
      } else {
        statusDiv.textContent = '❌ No admin panel URL found. Visit your admin panel first.';
        statusDiv.className = 'status error';
      }
    });
  });
  
  function checkStatus() {
    chrome.cookies.getAll({ domain: 'freelancer.com' }, function(cookies) {
      if (cookies.length > 0) {
        chrome.storage.local.get(['adminPanelUrl'], function(result) {
          if (result.adminPanelUrl) {
            statusDiv.textContent = `✅ Ready! Found ${cookies.length} cookies`;
            statusDiv.className = 'status success';
          } else {
            statusDiv.textContent = '⚠️ Please visit your admin panel first to set connection';
            statusDiv.className = 'status error';
          }
        });
      } else {
        statusDiv.textContent = '❌ No Freelancer.com cookies found. Please login first.';
        statusDiv.className = 'status error';
      }
    });
  }
});