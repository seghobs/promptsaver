// PromptVault - IndexedDB Manager
const DB_NAME = 'PromptVaultDB';
const DB_VERSION = 1;
const STORE_PROMPTS = 'prompts';
const STORE_CATEGORIES = 'categories';

let db = null;

function openDB() {
  return new Promise((resolve, reject) => {
    if (db) return resolve(db);
    const req = indexedDB.open(DB_NAME, DB_VERSION);

    req.onupgradeneeded = (e) => {
      const database = e.target.result;

      if (!database.objectStoreNames.contains(STORE_PROMPTS)) {
        const promptStore = database.createObjectStore(STORE_PROMPTS, {
          keyPath: 'id',
          autoIncrement: true
        });
        promptStore.createIndex('category', 'category', { unique: false });
        promptStore.createIndex('createdAt', 'createdAt', { unique: false });
      }

      if (!database.objectStoreNames.contains(STORE_CATEGORIES)) {
        const catStore = database.createObjectStore(STORE_CATEGORIES, {
          keyPath: 'id',
          autoIncrement: true
        });
        catStore.createIndex('name', 'name', { unique: true });
      }
    };

    req.onsuccess = (e) => {
      db = e.target.result;
      resolve(db);
    };

    req.onerror = (e) => reject(e.target.error);
  });
}

// ─── Categories ─────────────────────────────────────────────────────────────

export async function getCategories() {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_CATEGORIES, 'readonly');
    const store = tx.objectStore(STORE_CATEGORIES);
    const req = store.getAll();
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function addCategory(name, icon, color) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_CATEGORIES, 'readwrite');
    const store = tx.objectStore(STORE_CATEGORIES);
    const req = store.add({ name, icon, color, createdAt: Date.now() });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function deleteCategory(id) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_CATEGORIES, 'readwrite');
    const store = tx.objectStore(STORE_CATEGORIES);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function seedDefaultCategories() {
  const existing = await getCategories();
  if (existing.length > 0) return;
  const defaults = [
    { name: 'Kod', icon: 'fa-solid fa-code', color: '#6366f1' },
    { name: 'Görsel', icon: 'fa-solid fa-palette', color: '#ec4899' },
    { name: 'Müzik', icon: 'fa-solid fa-music', color: '#8b5cf6' },
    { name: 'Yazı', icon: 'fa-solid fa-pen-nib', color: '#14b8a6' },
    { name: 'Diğer', icon: 'fa-solid fa-box', color: '#64748b' },
  ];
  for (const cat of defaults) {
    await addCategory(cat.name, cat.icon, cat.color);
  }
}

// ─── Prompts ─────────────────────────────────────────────────────────────────

export async function getPrompts(category = null) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_PROMPTS, 'readonly');
    const store = tx.objectStore(STORE_PROMPTS);
    const req = store.getAll();
    req.onsuccess = () => {
      let results = req.result;
      if (category) results = results.filter(p => p.category === category);
      results.sort((a, b) => {
         const orderA = a.order !== undefined ? a.order : 0;
         const orderB = b.order !== undefined ? b.order : 0;
         if (orderA !== orderB) return orderA - orderB;
         return b.createdAt - a.createdAt; // fallback to newest first
      });
      resolve(results);
    };
    req.onerror = () => reject(req.error);
  });
}

export async function searchPrompts(query) {
  const all = await getPrompts();
  const q = query.toLowerCase();
  return all.filter(p =>
    p.title.toLowerCase().includes(q) ||
    p.content.toLowerCase().includes(q) ||
    (p.tags && p.tags.some(t => t.toLowerCase().includes(q)))
  );
}

export async function addPrompt(title, content, category, tags = []) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_PROMPTS, 'readwrite');
    const store = tx.objectStore(STORE_PROMPTS);
    const req = store.add({
      title, content, category, tags,
      createdAt: Date.now(),
      updatedAt: Date.now()
    });
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
}

export async function updatePrompt(id, title, content, category, tags = []) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_PROMPTS, 'readwrite');
    const store = tx.objectStore(STORE_PROMPTS);
    const getReq = store.get(id);
    getReq.onsuccess = () => {
      const existing = getReq.result;
      const updated = { ...existing, title, content, category, tags, updatedAt: Date.now() };
      const putReq = store.put(updated);
      putReq.onsuccess = () => resolve();
      putReq.onerror = () => reject(putReq.error);
    };
    getReq.onerror = () => reject(getReq.error);
  });
}

export async function deletePrompt(id) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_PROMPTS, 'readwrite');
    const store = tx.objectStore(STORE_PROMPTS);
    const req = store.delete(id);
    req.onsuccess = () => resolve();
    req.onerror = () => reject(req.error);
  });
}

export async function updatePromptOrders(orderUpdates) {
  const database = await openDB();
  return new Promise((resolve, reject) => {
    const tx = database.transaction(STORE_PROMPTS, 'readwrite');
    const store = tx.objectStore(STORE_PROMPTS);
    
    orderUpdates.forEach(update => {
       const req = store.get(update.id);
       req.onsuccess = () => {
         const p = req.result;
         if (p) {
           p.order = update.order;
           store.put(p);
         }
       };
    });
    
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
  });
}

export async function exportAllData() {
  const prompts = await getPrompts();
  const categories = await getCategories();
  return JSON.stringify({ prompts, categories }, null, 2);
}

export async function importData(jsonStr) {
  const { prompts, categories } = JSON.parse(jsonStr);
  for (const cat of categories) {
    try { await addCategory(cat.name, cat.icon, cat.color); } catch (_) {}
  }
  for (const p of prompts) {
    await addPrompt(p.title, p.content, p.category, p.tags || []);
  }
}
