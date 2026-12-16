chrome.action.onClicked.addListener(async tab => {
  try {
    await chrome.scripting.executeScript({target: {tabId: tab.id}, files: ['content.js']});
    await chrome.action.setBadgeText({tabId: tab.id, text: ''});
  } catch {
    await chrome.action.setBadgeText({tabId: tab.id, text: '!'});
    await chrome.action.setBadgeBackgroundColor({tabId: tab.id, color: '#b42318'});
    await chrome.action.setTitle({tabId: tab.id, title: 'Busca indisponível aqui. Abra uma página de site comum; páginas internas, loja e PDFs não são compatíveis.'});
  }
});
