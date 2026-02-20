'use strict';

// ─── State ───────────────────────────────────────────────────────
let state = {
  columns: [
    {
      id: 'c1', title: '📋 Backlog',
      color: '#c084fc',
      cards: [
        { id: 'k1', text: 'Research user personas and pain points', color: '#fef08a', label: 'Research', date: 'Feb 18' },
        { id: 'k2', text: 'Set up project repository and CI/CD pipeline', color: '#93c5fd', label: 'Dev', date: 'Feb 20' },
        { id: 'k3', text: 'Write project brief document', color: '#fdba74', label: 'Docs', date: 'Feb 22' },
      ]
    },
    {
      id: 'c2', title: '🔥 In Progress',
      color: '#fb923c',
      cards: [
        { id: 'k4', text: 'Design new landing page mockups', color: '#fda4af', label: 'Design', date: 'Feb 17' },
        { id: 'k5', text: 'Implement authentication flow', color: '#86efac', label: 'Dev', date: 'Feb 19' },
      ]
    },
    {
      id: 'c3', title: '👀 Review',
      color: '#60a5fa',
      cards: [
        { id: 'k6', text: 'API endpoint documentation', color: '#d8b4fe', label: 'Docs', date: 'Feb 16' },
      ]
    },
    {
      id: 'c4', title: '✅ Done',
      color: '#4ade80',
      cards: [
        { id: 'k7', text: 'Kick-off meeting with stakeholders', color: '#fef08a', label: 'Meeting', date: 'Feb 10' },
        { id: 'k8', text: 'Finalize tech stack decisions', color: '#fdba74', label: 'Planning', date: 'Feb 12' },
      ]
    }
  ]
};

const NOTE_COLORS = ['#fef08a','#fda4af','#93c5fd','#86efac','#fdba74','#d8b4fe'];
const PIN_COLORS  = ['#d94f4f','#4a7ab5','#4aaa6e','#e0aa30','#9b59b6','#e67e22'];
const COL_COLORS  = ['#c084fc','#fb923c','#60a5fa','#4ade80','#f87171','#fbbf24'];

let dragCard   = null;
let dragSrcCol = null;
let contextTarget = null;
let editingCard    = null;
let selectedColor  = NOTE_COLORS[0];
let nextId = 100;

// ─── Utils ───────────────────────────────────────────────────────

function uid() { return 'id' + (++nextId); }

function colById(id)  { return state.columns.find(c => c.id === id); }
function cardById(id) {
  for (const col of state.columns) {
    const card = col.cards.find(c => c.id === id);
    if (card) return { card, col };
  }
  return null;
}

function totalCards() {
  return state.columns.reduce((s, c) => s + c.cards.length, 0);
}

function pinColor(cardId) {
  // deterministic pin color from id
  const sum = [...cardId].reduce((a, c) => a + c.charCodeAt(0), 0);
  return PIN_COLORS[sum % PIN_COLORS.length];
}

function todayStr() {
  const d = new Date();
  return d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

// ─── Render ──────────────────────────────────────────────────────

function render() {
  const board = document.getElementById('board');
  board.innerHTML = '';

  state.columns.forEach((col, ci) => {
    const colEl = document.createElement('div');
    colEl.className = 'column';
    colEl.dataset.colId = col.id;
    colEl.style.animationDelay = ci * 0.07 + 's';

    colEl.innerHTML = `
      <div class="column-header">
        <div class="column-title-wrap">
          <div class="col-dot" style="background:${col.color}; box-shadow: 0 0 6px ${col.color}80"></div>
          <input class="column-title" value="${escHtml(col.title)}" data-col="${col.id}" maxlength="40" />
        </div>
        <span class="col-count">${col.cards.length}</span>
        <div class="column-actions">
          <button class="btn-icon delete-col" title="Delete column" data-col="${col.id}">✕</button>
        </div>
      </div>

      <div class="cards" data-col="${col.id}">
        ${col.cards.map(card => renderCard(card)).join('')}
      </div>

      <button class="btn-add-card" data-col="${col.id}">
        <span style="font-size:16px;line-height:1">+</span> Add card
      </button>

      <div class="add-card-form" id="form-${col.id}">
        <textarea placeholder="What needs to be done?" rows="3"></textarea>
        <div class="form-row">
          <div class="color-picker">
            ${NOTE_COLORS.map((c,i) => `
              <div class="color-swatch ${i===0?'active':''}" style="background:${c}" data-color="${c}" title="${c}"></div>
            `).join('')}
          </div>
        </div>
        <div class="form-actions">
          <button class="btn-save" data-col="${col.id}">Add Card</button>
          <button class="btn-cancel" data-col="${col.id}">Cancel</button>
        </div>
      </div>
    `;

    board.appendChild(colEl);
  });

  // Add column placeholder
  const placeholder = document.createElement('div');
  placeholder.className = 'add-column-placeholder';
  placeholder.innerHTML = `<div class="plus">+</div><div>New Column</div>`;
  placeholder.id = 'add-col-btn';
  board.appendChild(placeholder);

  document.getElementById('task-count').textContent = totalCards() + ' tasks';

  bindEvents();
}

function renderCard(card) {
  return `
    <div class="card" draggable="true" data-card="${card.id}" style="background:${card.color}">
      <div class="pin" style="background:${pinColor(card.id)}"></div>
      <div class="card-header">
        <div class="card-text">${escHtml(card.text)}</div>
        <button class="card-menu-btn" data-card="${card.id}" title="Options">⋯</button>
      </div>
      <div class="card-footer">
        ${card.label ? `<span class="card-label">${escHtml(card.label)}</span>` : '<span></span>'}
        <span class="card-date">${card.date || ''}</span>
      </div>
    </div>
  `;
}

function escHtml(str) {
  return str.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

// ─── Events ──────────────────────────────────────────────────────

function bindEvents() {
  // Column title edit
  document.querySelectorAll('.column-title').forEach(input => {
    input.addEventListener('change', e => {
      const col = colById(e.target.dataset.col);
      if (col) col.title = e.target.value;
    });
  });

  // Delete column
  document.querySelectorAll('.delete-col').forEach(btn => {
    btn.addEventListener('click', e => {
      const colId = btn.dataset.col;
      if (state.columns.find(c => c.id === colId)?.cards.length > 0) {
        if (!confirm('Delete this column and all its cards?')) return;
      }
      state.columns = state.columns.filter(c => c.id !== colId);
      render();
    });
  });

  // Open add card form
  document.querySelectorAll('.btn-add-card').forEach(btn => {
    btn.addEventListener('click', () => {
      const colId = btn.dataset.col;
      const form = document.getElementById('form-' + colId);
      form.classList.add('open');
      form.querySelector('textarea').focus();
      selectedColor = NOTE_COLORS[0];
    });
  });

  // Color swatches in forms
  document.querySelectorAll('.color-swatch').forEach(sw => {
    sw.addEventListener('click', e => {
      const parent = sw.closest('.color-picker');
      parent.querySelectorAll('.color-swatch').forEach(s => s.classList.remove('active'));
      sw.classList.add('active');
      selectedColor = sw.dataset.color;
      // update textarea bg
      const ta = sw.closest('.add-card-form').querySelector('textarea');
      ta.style.background = selectedColor;
    });
  });

  // Save card
  document.querySelectorAll('.btn-save').forEach(btn => {
    btn.addEventListener('click', () => {
      const colId = btn.dataset.col;
      const form = document.getElementById('form-' + colId);
      const text = form.querySelector('textarea').value.trim();
      if (!text) return;
      const col = colById(colId);
      col.cards.push({ id: uid(), text, color: selectedColor, label: '', date: todayStr() });
      form.classList.remove('open');
      form.querySelector('textarea').value = '';
      render();
    });
  });

  // Cancel form
  document.querySelectorAll('.btn-cancel').forEach(btn => {
    btn.addEventListener('click', () => {
      const form = document.getElementById('form-' + btn.dataset.col);
      form.classList.remove('open');
      form.querySelector('textarea').value = '';
    });
  });

  // Card context menu
  document.querySelectorAll('.card-menu-btn').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      contextTarget = { cardId: btn.dataset.card };
      showContextMenu(e.clientX, e.clientY);
    });
  });

  // Drag & Drop on cards
  document.querySelectorAll('.card').forEach(card => {
    card.addEventListener('dragstart', onDragStart);
    card.addEventListener('dragend',   onDragEnd);
  });

  // Drop zones on card containers
  document.querySelectorAll('.cards').forEach(zone => {
    zone.addEventListener('dragover',  onDragOver);
    zone.addEventListener('dragleave', onDragLeave);
    zone.addEventListener('drop',      onDrop);
  });

  // Drop on columns too
  document.querySelectorAll('.column').forEach(col => {
    col.addEventListener('dragover',  e => { e.preventDefault(); col.classList.add('drag-over'); });
    col.addEventListener('dragleave', e => { col.classList.remove('drag-over'); });
    col.addEventListener('drop',      e => { col.classList.remove('drag-over'); });
  });

  // Add column placeholder
  document.getElementById('add-col-btn').addEventListener('click', addColumn);
}

// ─── Drag & Drop ─────────────────────────────────────────────────

function onDragStart(e) {
  dragCard = e.currentTarget.dataset.card;
  dragSrcCol = e.currentTarget.closest('.cards').dataset.col;
  e.currentTarget.classList.add('dragging');
  e.dataTransfer.effectAllowed = 'move';
}

function onDragEnd(e) {
  e.currentTarget.classList.remove('dragging');
  dragCard = null;
  dragSrcCol = null;
  document.querySelectorAll('.drag-over').forEach(el => el.classList.remove('drag-over'));
}

function onDragOver(e) {
  e.preventDefault();
  e.currentTarget.classList.add('drag-over');
}

function onDragLeave(e) {
  e.currentTarget.classList.remove('drag-over');
}

function onDrop(e) {
  e.preventDefault();
  e.stopPropagation();
  const zone = e.currentTarget;
  zone.classList.remove('drag-over');

  if (!dragCard) return;

  const destColId = zone.dataset.col;
  const srcCol  = colById(dragSrcCol);
  const destCol = colById(destColId);
  if (!srcCol || !destCol) return;

  const cardIdx = srcCol.cards.findIndex(c => c.id === dragCard);
  if (cardIdx === -1) return;

  const [movedCard] = srcCol.cards.splice(cardIdx, 1);

  // Insert near drop position
  const afterCard = getCardAfterDrag(zone, e.clientY);
  if (afterCard) {
    const idx = destCol.cards.findIndex(c => c.id === afterCard);
    destCol.cards.splice(idx, 0, movedCard);
  } else {
    destCol.cards.push(movedCard);
  }

  render();
}

function getCardAfterDrag(container, y) {
  const cards = [...container.querySelectorAll('.card:not(.dragging)')];
  for (const card of cards) {
    const box = card.getBoundingClientRect();
    if (y < box.top + box.height / 2) return card.dataset.card;
  }
  return null;
}

// ─── Context Menu ────────────────────────────────────────────────

function showContextMenu(x, y) {
  const menu = document.getElementById('context-menu');
  menu.classList.add('open');
  const { innerWidth: W, innerHeight: H } = window;
  menu.style.left = Math.min(x, W - 160) + 'px';
  menu.style.top  = Math.min(y, H - 150) + 'px';
}

function hideContextMenu() {
  document.getElementById('context-menu').classList.remove('open');
}

document.addEventListener('click', hideContextMenu);
document.addEventListener('keydown', e => { if (e.key === 'Escape') hideContextMenu(); });

document.getElementById('menu-edit').addEventListener('click', () => {
  if (!contextTarget?.cardId) return;
  hideContextMenu();
  const { card } = cardById(contextTarget.cardId) || {};
  if (!card) return;
  editingCard = card;
  document.getElementById('edit-text').value = card.text;
  document.getElementById('edit-label').value = card.label || '';
  document.getElementById('modal-overlay').classList.add('open');
});

document.getElementById('menu-delete').addEventListener('click', () => {
  if (!contextTarget?.cardId) return;
  hideContextMenu();
  const res = cardById(contextTarget.cardId);
  if (!res) return;
  res.col.cards = res.col.cards.filter(c => c.id !== contextTarget.cardId);
  render();
});

// Change note color from context menu
document.querySelectorAll('.menu-color').forEach(el => {
  el.addEventListener('click', () => {
    if (!contextTarget?.cardId) return;
    const { card } = cardById(contextTarget.cardId) || {};
    if (card) { card.color = el.dataset.color; render(); }
    hideContextMenu();
  });
});

// ─── Edit Modal ──────────────────────────────────────────────────

document.getElementById('modal-save').addEventListener('click', () => {
  if (!editingCard) return;
  editingCard.text  = document.getElementById('edit-text').value.trim() || editingCard.text;
  editingCard.label = document.getElementById('edit-label').value.trim();
  editingCard = null;
  document.getElementById('modal-overlay').classList.remove('open');
  render();
});

document.getElementById('modal-cancel').addEventListener('click', () => {
  editingCard = null;
  document.getElementById('modal-overlay').classList.remove('open');
});

document.getElementById('modal-overlay').addEventListener('click', e => {
  if (e.target === e.currentTarget) {
    editingCard = null;
    document.getElementById('modal-overlay').classList.remove('open');
  }
});

// ─── Add Column ──────────────────────────────────────────────────

function addColumn() {
  const idx = state.columns.length;
  state.columns.push({
    id: uid(),
    title: '🆕 New Column',
    color: COL_COLORS[idx % COL_COLORS.length],
    cards: []
  });
  render();
  // Focus new title
  const titles = document.querySelectorAll('.column-title');
  const last = titles[titles.length - 1];
  if (last) { last.focus(); last.select(); }
}

// ─── Header add button ───────────────────────────────────────────

document.getElementById('add-col-header').addEventListener('click', addColumn);

// ─── Init ────────────────────────────────────────────────────────

render();
