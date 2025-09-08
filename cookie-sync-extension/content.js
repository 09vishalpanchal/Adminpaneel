// Content script that runs on Freelancer.com
(function() {
  'use strict';
  
  // Auto-detect admin panel URL from same browser
  if (window.location.hostname.includes('localhost') || 
      window.location.hostname.includes('replit')) {
    
    // Check if this is the admin panel
    if (window.location.pathname.includes('/admin')) {
      // Set the admin panel URL
      chrome.runtime.sendMessage({
        action: "setAdminUrl",
        url: window.location.origin
      });
    }
  }
  
  // If on Freelancer.com, auto-sync cookies
  if (window.location.hostname.includes('freelancer.com')) {
    // Wait for page to fully load
    if (document.readyState === 'loading') {
      document.addEventListener('DOMContentLoaded', autoSync);
    } else {
      autoSync();
    }
    
    function autoSync() {
      setTimeout(() => {
        chrome.runtime.sendMessage({ action: "syncCookies" });
      }, 3000);
    }
    
    // Also sync when user logs in or navigates
    let lastUrl = location.href;
    new MutationObserver(() => {
      const url = location.href;
      if (url !== lastUrl) {
        lastUrl = url;
        setTimeout(autoSync, 2000);
      }
    }).observe(document, { subtree: true, childList: true });
  }
})();