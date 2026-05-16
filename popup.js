/* ── popup.js ── PromptVault App Logic ─── */
import {
  getCategories,
  addCategory,
  deleteCategory,
  seedDefaultCategories,
  getPrompts,
  searchPrompts,
  addPrompt,
  updatePrompt,
  deletePrompt,
  exportAllData,
  importData,
  updatePromptOrders
} from './db.js';

// ── State ────────────────────────────────
let categories = [];
let currentCat = 'all';   // category name or 'all'
let editingPromptId = null;
let deleteTarget = null;
let selectedColor = '#6366f1';
let viewingPromptId = null;
let searchQuery = '';
let currentVariables = {};
let currentViewPrompt = null;
let currentPrompts = [];
let selectedIndex = -1;

// ── Helpers ───────────────────────────────
function formatDate(ts) {
    const d = new Date(ts);
    return d.toLocaleDateString('tr-TR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function showToast(msg, type = '') {
    const t = document.getElementById('toast');
    let icon = '';
    if (msg.includes('✅')) { icon = '<i class="fa-solid fa-check"></i> '; msg = msg.replace('✅ ', '').replace('✅', ''); }
    else if (msg.includes('❌')) { icon = '<i class="fa-solid fa-xmark"></i> '; msg = msg.replace('❌ ', '').replace('❌', ''); }
    else if (msg.includes('⚠️')) { icon = '<i class="fa-solid fa-triangle-exclamation"></i> '; msg = msg.replace('⚠️ ', '').replace('⚠️', ''); }
    else if (msg.includes('🗑️')) { icon = '<i class="fa-solid fa-trash"></i> '; msg = msg.replace('🗑️ ', '').replace('🗑️', ''); }
    
    t.innerHTML = icon + msg;
    t.className = 'toast show ' + type;
    clearTimeout(t._timer);
    t._timer = setTimeout(() => { t.className = 'toast'; }, 2500);
}

function openModal(id) { document.getElementById(id).classList.add('open'); }
function closeModal(id) { document.getElementById(id).classList.remove('open'); }

// ── Categories ────────────────────────────
async function loadCategories() {
    categories = await getCategories();
    renderCategoryPills();
    populateCategorySelect();
}

function getCatMeta(name) {
    return categories.find(c => c.name === name) || { icon: 'fa-solid fa-box', color: '#64748b' };
}

function renderCategoryPills() {
    const list = document.getElementById('categoriesList');
    const allActive = currentCat === 'all';
    list.innerHTML = `
    <button class="cat-pill ${allActive ? 'active' : ''}" data-cat="all" style="--cat-color:#6366f1">
      <span>🗂️</span> Tümü
    </button>
  `;
    categories.forEach(cat => {
        const active = currentCat === cat.name;
        const btn = document.createElement('button');
        btn.className = `cat-pill ${active ? 'active' : ''}`;
        btn.dataset.cat = cat.name;
        btn.style.setProperty('--cat-color', cat.color);
        btn.innerHTML = `<span><i class="${cat.icon}"></i></span> ${cat.name}`;
        btn.addEventListener('click', () => { currentCat = cat.name; renderCategoryPills(); loadPrompts(); });
        list.appendChild(btn);
    });

    // re-attach "all" listener
    list.querySelector('[data-cat="all"]').addEventListener('click', () => {
        currentCat = 'all';
        renderCategoryPills();
        loadPrompts();
    });
}

function populateCategorySelect() {
    const sel = document.getElementById('promptCategory');
    sel.innerHTML = categories.map(c =>
        `<option value="${c.name}">${c.name}</option>`
    ).join('');
}

// ── Prompts ───────────────────────────────
async function loadPrompts() {
    let prompts;
    if (searchQuery.trim()) {
        prompts = await searchPrompts(searchQuery);
        if (currentCat !== 'all') prompts = prompts.filter(p => p.category === currentCat);
    } else {
        prompts = await getPrompts(currentCat === 'all' ? null : currentCat);
    }
    currentPrompts = prompts;
    selectedIndex = -1;
    renderPrompts(prompts);
    document.getElementById('promptCount').textContent = `${prompts.length} prompt`;
}

function renderPrompts(prompts) {
    const list = document.getElementById('promptsList');
    const empty = document.getElementById('emptyState');

    if (!prompts.length) {
        list.innerHTML = '';
        empty.style.display = 'flex';
        return;
    }
    empty.style.display = 'none';
    list.innerHTML = '';

    prompts.forEach(p => {
        const meta = getCatMeta(p.category);
        const card = document.createElement('div');
        card.className = 'prompt-card';
        card.style.setProperty('--cat-color', meta.color);

        const tagsHTML = (p.tags || []).slice(0, 3).map(t => `<span class="tag-chip">#${t}</span>`).join('');

        card.innerHTML = `
      <div class="prompt-card-header">
        <div class="prompt-card-title">${escapeHtml(p.title)}</div>
        <div class="prompt-card-actions">
          <button class="card-action-btn copy-btn" title="Kopyala" data-id="${p.id}"><i class="fa-solid fa-copy"></i></button>
          <button class="card-action-btn edit-btn" title="Düzenle" data-id="${p.id}"><i class="fa-solid fa-pen"></i></button>
          <button class="card-action-btn danger del-btn" title="Sil" data-id="${p.id}"><i class="fa-solid fa-trash"></i></button>
        </div>
      </div>
      <div class="prompt-card-preview">${escapeHtml(p.content)}</div>
      <div class="prompt-card-footer">
        <div class="prompt-card-tags">${tagsHTML}</div>
        <span class="prompt-card-date">${formatDate(p.createdAt)}</span>
      </div>
    `;

        // click card → view
        card.addEventListener('click', (e) => {
            if (e.target.closest('.card-action-btn')) return;
            openViewModal(p);
        });

        card.querySelector('.copy-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            copyPrompt(p.content);
        });

        card.querySelector('.edit-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            openEditPromptModal(p);
        });

        card.querySelector('.del-btn').addEventListener('click', (e) => {
            e.stopPropagation();
            triggerDelete(p.id);
        });

        // Drag and drop
        card.draggable = true;
        card.addEventListener('dragstart', (e) => {
            e.dataTransfer.setData('text/plain', p.id);
            card.classList.add('dragging');
        });
        card.addEventListener('dragend', () => {
            card.classList.remove('dragging');
        });
        card.addEventListener('dragover', (e) => {
            e.preventDefault();
            const draggingCard = document.querySelector('.dragging');
            if (draggingCard && draggingCard !== card) {
                const bounding = card.getBoundingClientRect();
                const offset = e.clientY - bounding.top;
                if (offset > bounding.height / 2) {
                    list.insertBefore(draggingCard, card.nextSibling);
                } else {
                    list.insertBefore(draggingCard, card);
                }
            }
        });

        list.appendChild(card);
    });

    list.addEventListener('drop', async (e) => {
        e.preventDefault();
        const cards = Array.from(list.querySelectorAll('.prompt-card'));
        const orderUpdates = cards.map((c, i) => ({
            id: Number(c.querySelector('.copy-btn').dataset.id),
            order: i
        }));
        try {
            await updatePromptOrders(orderUpdates);
        } catch(err) { console.error('Sıralama güncellenemedi', err); }
    });
}

function escapeHtml(str) {
    return String(str)
        .replace(/&/g, '&amp;').replace(/</g, '&lt;')
        .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

function copyPrompt(content) {
    navigator.clipboard.writeText(content)
        .then(() => showToast('✅ Kopyalandı!', 'success'))
        .catch(() => showToast('❌ Kopyalanamadı', 'error'));
}

// ── View Modal ────────────────────────────
function openViewModal(p) {
    currentViewPrompt = p;
    viewingPromptId = p.id;
    document.getElementById('viewTitle').textContent = p.title;
    const meta = getCatMeta(p.category);
    const badge = document.getElementById('viewCatBadge');
    badge.innerHTML = `<i class="${meta.icon}"></i> ${p.category}`;
    badge.style.background = `${meta.color}22`;
    badge.style.borderColor = `${meta.color}55`;
    badge.style.color = meta.color;
    
    // Parse variables [Var]
    const regex = /\[([^\]]+)\]/g;
    const matches = [...p.content.matchAll(regex)];
    const varNames = [...new Set(matches.map(m => m[1]))];
    
    const varContainer = document.getElementById('variablesContainer');
    if (varNames.length > 0) {
        varContainer.style.display = 'flex';
        currentVariables = {};
        varNames.forEach(v => currentVariables[v] = '');
        
        varContainer.innerHTML = varNames.map(v => `
            <div class="form-group">
                <label>${escapeHtml(v)}</label>
                <input type="text" class="var-input" data-var="${escapeHtml(v)}" placeholder="Değer girin..." />
            </div>
        `).join('');
        
        varContainer.querySelectorAll('.var-input').forEach(inp => {
            inp.addEventListener('input', (e) => {
                currentVariables[e.target.dataset.var] = e.target.value;
                renderViewContent();
            });
        });
    } else {
        varContainer.style.display = 'none';
        currentVariables = {};
    }
    
    renderViewContent();
    
    const tagsEl = document.getElementById('viewTags');
    tagsEl.innerHTML = (p.tags || []).map(t => `<span class="tag-chip">#${t}</span>`).join('');
    document.getElementById('viewDate').innerHTML = `<i class="fa-regular fa-calendar"></i> ${formatDate(p.createdAt)}`;
    openModal('viewModal');
}

function renderViewContent() {
    if (!currentViewPrompt) return;
    let html = escapeHtml(currentViewPrompt.content);
    
    Object.keys(currentVariables).forEach(v => {
        const val = currentVariables[v] ? escapeHtml(currentVariables[v]) : `[${escapeHtml(v)}]`;
        const displayHtml = currentVariables[v] ? `<span class="var-filled">${val}</span>` : `<span class="var-highlight">${val}</span>`;
        const escapedVar = `\\[${escapeRegex(v)}\\]`;
        const regex = new RegExp(escapedVar, 'g');
        html = html.replace(regex, displayHtml);
    });
    
    document.getElementById('viewContent').innerHTML = html;
}

function escapeRegex(string) {
    return string.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

// ── Add/Edit Prompt Modal ─────────────────
function openAddPromptModal() {
    editingPromptId = null;
    document.getElementById('modalTitle').textContent = 'Yeni Prompt';
    document.getElementById('promptTitle').value = '';
    document.getElementById('promptContent').value = '';
    document.getElementById('promptTags').value = '';
    populateCategorySelect();
    openModal('promptModal');
    setTimeout(() => document.getElementById('promptTitle').focus(), 100);
}

function openEditPromptModal(p) {
    editingPromptId = p.id;
    document.getElementById('modalTitle').textContent = 'Prompt Düzenle';
    document.getElementById('promptTitle').value = p.title;
    document.getElementById('promptContent').value = p.content;
    document.getElementById('promptTags').value = (p.tags || []).join(', ');
    populateCategorySelect();
    document.getElementById('promptCategory').value = p.category;
    closeModal('viewModal');
    openModal('promptModal');
}

async function savePrompt() {
    const title = document.getElementById('promptTitle').value.trim();
    const content = document.getElementById('promptContent').value.trim();
    const category = document.getElementById('promptCategory').value;
    const tagsRaw = document.getElementById('promptTags').value;
    const tags = tagsRaw.split(',').map(t => t.trim()).filter(Boolean);

    if (!title) { showToast('⚠️ Başlık zorunlu', 'error'); return; }
    if (!content) { showToast('⚠️ İçerik zorunlu', 'error'); return; }

    try {
        if (editingPromptId) {
            await updatePrompt(editingPromptId, title, content, category, tags);
            showToast('✅ Güncellendi!', 'success');
        } else {
            await addPrompt(title, content, category, tags);
            showToast('✅ Kaydedildi!', 'success');
        }
        closeModal('promptModal');
        loadPrompts();
    } catch (err) {
        showToast('❌ Hata: ' + err.message, 'error');
    }
}

// ── Delete ────────────────────────────────
function triggerDelete(id) {
    deleteTarget = id;
    openModal('confirmModal');
}

async function confirmDeletion() {
    if (!deleteTarget) return;
    try {
        await deletePrompt(deleteTarget);
        deleteTarget = null;
        closeModal('confirmModal');
        closeModal('viewModal');
        showToast('🗑️ Silindi', '');
        loadPrompts();
    } catch (err) {
        showToast('❌ Silinemedi', 'error');
    }
}

// ── Category Modal ────────────────────────
function openCatModal() {
    document.getElementById('catName').value = '';
    document.getElementById('catIcon').value = '';
    selectedColor = '#6366f1';
    document.querySelectorAll('.color-opt').forEach(el => {
        el.classList.toggle('selected', el.dataset.color === selectedColor);
    });
    openModal('catModal');
    setTimeout(() => document.getElementById('catIcon').focus(), 100);
}

async function saveCat() {
    const name = document.getElementById('catName').value.trim();
    const icon = document.getElementById('catIcon').value.trim() || 'fa-solid fa-folder';
    if (!name) { showToast('⚠️ Kategori adı zorunlu', 'error'); return; }
    try {
        await addCategory(name, icon, selectedColor);
        closeModal('catModal');
        await loadCategories();
        showToast(`✅ "${name}" eklendi!`, 'success');
    } catch (err) {
        showToast('❌ Bu kategori zaten var', 'error');
    }
}

// ── Search ────────────────────────────────
function initSearch() {
    const input = document.getElementById('searchInput');
    const clear = document.getElementById('clearSearch');
    let timer;
    input.addEventListener('input', () => {
        searchQuery = input.value;
        clear.style.display = searchQuery ? 'block' : 'none';
        clearTimeout(timer);
        timer = setTimeout(loadPrompts, 200);
    });
    clear.addEventListener('click', () => {
        input.value = '';
        searchQuery = '';
        clear.style.display = 'none';
        loadPrompts();
    });
}

// ── Export / Import ───────────────────────
async function handleExport() {
    const data = await exportAllData();
    const blob = new Blob([data], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `promptvault-backup-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    URL.revokeObjectURL(url);
    showToast('✅ Dışa aktarıldı!', 'success');
}

function handleImportClick() {
    document.getElementById('importInput').click();
}

async function handleImportFile(e) {
    const file = e.target.files[0];
    if (!file) return;
    const text = await file.text();
    try {
        await importData(text);
        await loadCategories();
        await loadPrompts();
        showToast('✅ İçe aktarıldı!', 'success');
    } catch (err) {
        showToast('❌ Geçersiz dosya', 'error');
    }
    e.target.value = '';
}

// ── Event Listeners ───────────────────────
function attachListeners() {
    // Header
    document.getElementById('addPromptBtn').addEventListener('click', openAddPromptModal);
    document.getElementById('exportBtn').addEventListener('click', handleExport);
    document.getElementById('importBtn').addEventListener('click', handleImportClick);
    document.getElementById('importInput').addEventListener('change', handleImportFile);

    // Category
    document.getElementById('addCatBtn').addEventListener('click', openCatModal);
    document.getElementById('saveCatBtn').addEventListener('click', saveCat);
    document.getElementById('cancelCatModal').addEventListener('click', () => closeModal('catModal'));
    document.getElementById('closeCatModal').addEventListener('click', () => closeModal('catModal'));

    // Color picks
    document.querySelectorAll('.color-opt').forEach(el => {
        el.addEventListener('click', () => {
            selectedColor = el.dataset.color;
            document.querySelectorAll('.color-opt').forEach(c => c.classList.remove('selected'));
            el.classList.add('selected');
        });
    });

    // Prompt modal
    document.getElementById('savePromptBtn').addEventListener('click', savePrompt);
    document.getElementById('cancelPromptModal').addEventListener('click', () => closeModal('promptModal'));
    document.getElementById('closePromptModal').addEventListener('click', () => closeModal('promptModal'));

    // View modal
    document.getElementById('closeViewModal').addEventListener('click', () => closeModal('viewModal'));
    document.getElementById('viewCopyBtn').addEventListener('click', () => {
        if (!currentViewPrompt) return;
        let text = currentViewPrompt.content;
        Object.keys(currentVariables).forEach(v => {
            if (currentVariables[v]) {
                const escapedVar = `\\[${escapeRegex(v)}\\]`;
                const regex = new RegExp(escapedVar, 'g');
                text = text.replace(regex, currentVariables[v]);
            }
        });
        copyPrompt(text);
    });
    document.getElementById('viewEditBtn').addEventListener('click', async () => {
        if (!viewingPromptId) return;
        const all = await getPrompts();
        const p = all.find(x => x.id === viewingPromptId);
        if (p) openEditPromptModal(p);
    });
    document.getElementById('viewDeleteBtn').addEventListener('click', () => {
        closeModal('viewModal');
        triggerDelete(viewingPromptId);
    });

    // Confirm delete
    document.getElementById('confirmDelete').addEventListener('click', confirmDeletion);
    document.getElementById('cancelDelete').addEventListener('click', () => { deleteTarget = null; closeModal('confirmModal'); });
    document.getElementById('closeConfirm').addEventListener('click', () => { deleteTarget = null; closeModal('confirmModal'); });

    // Close modal on overlay click
    document.querySelectorAll('.modal-overlay').forEach(overlay => {
        overlay.addEventListener('click', (e) => {
            if (e.target === overlay) overlay.classList.remove('open');
        });
    });

    // Keyboard shortcuts
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            ['promptModal', 'catModal', 'viewModal', 'confirmModal'].forEach(m => closeModal(m));
        }
        if ((e.ctrlKey || e.metaKey) && e.key === 'n') {
            e.preventDefault();
            openAddPromptModal();
        }
        
        // Navigation logic
        if (document.querySelector('.modal-overlay.open')) return;
        const cards = document.querySelectorAll('.prompt-card');
        if (!cards.length) return;
        
        if (e.key === 'ArrowDown') {
            e.preventDefault();
            selectedIndex = (selectedIndex + 1) % cards.length;
            updateSelection(cards);
        } else if (e.key === 'ArrowUp') {
            e.preventDefault();
            selectedIndex = (selectedIndex - 1 + cards.length) % cards.length;
            updateSelection(cards);
        } else if (e.key === 'Enter') {
            e.preventDefault();
            if (selectedIndex >= 0 && selectedIndex < cards.length) {
                cards[selectedIndex].click();
            }
        }
    });
}

function updateSelection(cards) {
    cards.forEach((c, i) => {
        if (i === selectedIndex) {
            c.classList.add('focused');
            c.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        } else {
            c.classList.remove('focused');
        }
    });
}

// ── Init ──────────────────────────────────
async function init() {
    await seedDefaultCategories();
    await loadCategories();
    await loadPrompts();
    initSearch();
    attachListeners();
}

document.addEventListener('DOMContentLoaded', init);
