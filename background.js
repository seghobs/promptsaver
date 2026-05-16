import { addPrompt, getCategories, addCategory } from './db.js';

// Setup Context Menu on install
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'save-to-promptvault',
    title: 'PromptVault\'a Kaydet',
    contexts: ['selection']
  });
});

// Handle Context Menu Click
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'save-to-promptvault') {
    const text = info.selectionText;
    if (text) {
      try {
        // Prepare title from the first few words
        let title = text.trim().split(/\s+/).slice(0, 5).join(' ');
        if (text.length > title.length) title += '...';
        
        // Make sure we have a default category
        const cats = await getCategories();
        let catName = 'Diğer';
        if (cats.length > 0) {
            // Find 'Diğer' or use the first one
            const hasDiger = cats.find(c => c.name === 'Diğer');
            if (hasDiger) catName = 'Diğer';
            else catName = cats[0].name;
        }

        await addPrompt(title, text, catName, []);
      } catch (err) {
        console.error('Prompt kaydedilirken hata:', err);
      }
    }
  }
});
