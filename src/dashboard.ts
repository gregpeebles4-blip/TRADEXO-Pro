import { getUser, logout, onAuthChange, AUTH_EVENTS } from '@netlify/identity';

interface Followup {
  id: number;
  userId: string;
  contactName: string;
  contactEmail: string | null;
  contactPhone: string | null;
  company: string | null;
  notes: string | null;
  status: string;
  priority: string;
  nextContactDate: string | null;
  createdAt: string;
  updatedAt: string;
}

let allFollowups: Followup[] = [];
let deleteTargetId: number | null = null;

// ── API helpers ──────────────────────────────────────────────

async function apiFetch(method: string, path: string, body?: object): Promise<Response | null> {
  const res = await fetch(path, {
    method,
    headers: { 'Content-Type': 'application/json' },
    credentials: 'same-origin',
    body: body ? JSON.stringify(body) : undefined,
  });
  if (res.status === 401) {
    window.location.href = '/login.html';
    return null;
  }
  return res;
}

async function loadFollowups() {
  document.getElementById('loading-state')!.style.display = 'flex';
  document.getElementById('followups-table')!.style.display = 'none';
  document.getElementById('empty-state')!.style.display = 'none';
  document.getElementById('no-results-state')!.style.display = 'none';

  const res = await apiFetch('GET', '/api/followups');
  if (!res) return;

  if (!res.ok) {
    showToast('Failed to load follow-ups', 'error');
    document.getElementById('loading-state')!.style.display = 'none';
    return;
  }

  allFollowups = await res.json();
  document.getElementById('loading-state')!.style.display = 'none';
  applyFilters();
  updateStats();
}

// ── Rendering ────────────────────────────────────────────────

function statusLabel(status: string): string {
  const map: Record<string, string> = {
    new_lead: 'New Lead',
    contacted: 'Contacted',
    in_progress: 'In Progress',
    converted: 'Converted',
    lost: 'Lost',
  };
  return map[status] ?? status;
}

function priorityLabel(priority: string): string {
  return priority.charAt(0).toUpperCase() + priority.slice(1);
}

function formatDate(dateStr: string | null): string {
  if (!dateStr) return '—';
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
}

function isOverdue(dateStr: string | null): boolean {
  if (!dateStr) return false;
  return new Date(dateStr + 'T00:00:00') < new Date(new Date().toDateString());
}

function renderRow(f: Followup): string {
  const initials = f.contactName.split(' ').map(n => n[0]).join('').toUpperCase().slice(0, 2);
  const overdue = isOverdue(f.nextContactDate);

  return `
    <tr data-id="${f.id}">
      <td>
        <div class="contact-name">${escapeHtml(f.contactName)}</div>
        ${f.company ? `<div class="contact-company">${escapeHtml(f.company)}</div>` : ''}
      </td>
      <td>
        <div class="contact-detail">${f.contactEmail ? escapeHtml(f.contactEmail) : '—'}</div>
        ${f.contactPhone ? `<div class="contact-detail">${escapeHtml(f.contactPhone)}</div>` : ''}
      </td>
      <td>
        <span class="status-badge status-${f.status}">${statusLabel(f.status)}</span>
      </td>
      <td>
        <span class="priority-badge priority-${f.priority}">
          <span class="priority-dot"></span>
          ${priorityLabel(f.priority)}
        </span>
      </td>
      <td>
        <span class="next-date ${overdue ? 'overdue' : ''}">${formatDate(f.nextContactDate)}</span>
      </td>
      <td>
        <div class="actions-cell">
          <button class="action-btn edit-btn" data-id="${f.id}" title="Edit" aria-label="Edit follow-up">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
              <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
            </svg>
          </button>
          <button class="action-btn delete-btn" data-id="${f.id}" title="Delete" aria-label="Delete follow-up">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="3 6 5 6 21 6"/>
              <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/>
            </svg>
          </button>
        </div>
      </td>
    </tr>`;
}

function applyFilters() {
  const search = (document.getElementById('search-input') as HTMLInputElement).value.toLowerCase().trim();
  const statusFilter = (document.getElementById('filter-status') as HTMLSelectElement).value;
  const priorityFilter = (document.getElementById('filter-priority') as HTMLSelectElement).value;

  const filtered = allFollowups.filter(f => {
    const matchSearch = !search ||
      f.contactName.toLowerCase().includes(search) ||
      (f.company?.toLowerCase().includes(search)) ||
      (f.contactEmail?.toLowerCase().includes(search));
    const matchStatus = !statusFilter || f.status === statusFilter;
    const matchPriority = !priorityFilter || f.priority === priorityFilter;
    return matchSearch && matchStatus && matchPriority;
  });

  const tbody = document.getElementById('followups-tbody')!;
  const table = document.getElementById('followups-table')!;
  const empty = document.getElementById('empty-state')!;
  const noResults = document.getElementById('no-results-state')!;
  const countEl = document.getElementById('table-count')!;

  if (allFollowups.length === 0) {
    table.style.display = 'none';
    empty.style.display = 'flex';
    noResults.style.display = 'none';
    countEl.textContent = '';
    return;
  }

  if (filtered.length === 0) {
    table.style.display = 'none';
    empty.style.display = 'none';
    noResults.style.display = 'flex';
    countEl.textContent = '';
    return;
  }

  tbody.innerHTML = filtered.map(renderRow).join('');
  table.style.display = 'table';
  empty.style.display = 'none';
  noResults.style.display = 'none';
  countEl.textContent = `${filtered.length} of ${allFollowups.length}`;
}

function updateStats() {
  const total = allFollowups.length;
  const newLeads = allFollowups.filter(f => f.status === 'new_lead').length;
  const inProgress = allFollowups.filter(f => f.status === 'in_progress' || f.status === 'contacted').length;
  const converted = allFollowups.filter(f => f.status === 'converted').length;

  document.getElementById('stat-total')!.textContent = String(total);
  document.getElementById('stat-new')!.textContent = String(newLeads);
  document.getElementById('stat-progress')!.textContent = String(inProgress);
  document.getElementById('stat-converted')!.textContent = String(converted);
}

// ── Modal ────────────────────────────────────────────────────

function openModal(followup?: Followup) {
  const overlay = document.getElementById('modal-overlay')!;
  const title = document.getElementById('modal-title')!;
  const errorEl = document.getElementById('modal-error')!;

  errorEl.style.display = 'none';

  if (followup) {
    title.textContent = 'Edit Follow-Up';
    (document.getElementById('edit-id') as HTMLInputElement).value = String(followup.id);
    (document.getElementById('f-contact-name') as HTMLInputElement).value = followup.contactName;
    (document.getElementById('f-company') as HTMLInputElement).value = followup.company ?? '';
    (document.getElementById('f-email') as HTMLInputElement).value = followup.contactEmail ?? '';
    (document.getElementById('f-phone') as HTMLInputElement).value = followup.contactPhone ?? '';
    (document.getElementById('f-status') as HTMLSelectElement).value = followup.status;
    (document.getElementById('f-priority') as HTMLSelectElement).value = followup.priority;
    (document.getElementById('f-next-date') as HTMLInputElement).value = followup.nextContactDate ?? '';
    (document.getElementById('f-notes') as HTMLTextAreaElement).value = followup.notes ?? '';
  } else {
    title.textContent = 'New Follow-Up';
    (document.getElementById('followup-form') as HTMLFormElement).reset();
    (document.getElementById('edit-id') as HTMLInputElement).value = '';
    (document.getElementById('f-priority') as HTMLSelectElement).value = 'medium';
    (document.getElementById('f-status') as HTMLSelectElement).value = 'new_lead';
  }

  overlay.classList.add('open');
  (document.getElementById('f-contact-name') as HTMLInputElement).focus();
}

function closeModal() {
  document.getElementById('modal-overlay')!.classList.remove('open');
}

async function saveFollowup() {
  const saveBtn = document.getElementById('modal-save') as HTMLButtonElement;
  const errorEl = document.getElementById('modal-error')!;
  const editId = (document.getElementById('edit-id') as HTMLInputElement).value;

  const contactName = (document.getElementById('f-contact-name') as HTMLInputElement).value.trim();
  if (!contactName) {
    errorEl.textContent = 'Contact name is required.';
    errorEl.style.display = 'block';
    return;
  }

  const payload = {
    contactName,
    company:         (document.getElementById('f-company') as HTMLInputElement).value.trim(),
    contactEmail:    (document.getElementById('f-email') as HTMLInputElement).value.trim(),
    contactPhone:    (document.getElementById('f-phone') as HTMLInputElement).value.trim(),
    status:          (document.getElementById('f-status') as HTMLSelectElement).value,
    priority:        (document.getElementById('f-priority') as HTMLSelectElement).value,
    nextContactDate: (document.getElementById('f-next-date') as HTMLInputElement).value || null,
    notes:           (document.getElementById('f-notes') as HTMLTextAreaElement).value.trim(),
  };

  saveBtn.disabled = true;
  saveBtn.textContent = 'Saving...';
  errorEl.style.display = 'none';

  try {
    const method = editId ? 'PUT' : 'POST';
    const path   = editId ? `/api/followups/${editId}` : '/api/followups';
    const res = await apiFetch(method, path, payload);
    if (!res) return;

    if (!res.ok) {
      const err = await res.json().catch(() => ({ error: 'Unknown error' }));
      errorEl.textContent = err.error || 'Failed to save. Please try again.';
      errorEl.style.display = 'block';
      return;
    }

    closeModal();
    await loadFollowups();
    showToast(editId ? 'Follow-up updated' : 'Follow-up created', 'success');
  } finally {
    saveBtn.disabled = false;
    saveBtn.textContent = 'Save Follow-Up';
  }
}

// ── Delete ───────────────────────────────────────────────────

function openConfirm(id: number) {
  deleteTargetId = id;
  document.getElementById('confirm-dialog')!.classList.add('open');
}

function closeConfirm() {
  deleteTargetId = null;
  document.getElementById('confirm-dialog')!.classList.remove('open');
}

async function deleteFollowup() {
  if (!deleteTargetId) return;

  const btn = document.getElementById('confirm-delete') as HTMLButtonElement;
  btn.disabled = true;
  btn.textContent = 'Deleting...';

  const res = await apiFetch('DELETE', `/api/followups/${deleteTargetId}`);
  btn.disabled = false;
  btn.textContent = 'Delete';
  closeConfirm();

  if (!res) return;
  if (res.ok || res.status === 204) {
    await loadFollowups();
    showToast('Follow-up deleted', 'success');
  } else {
    showToast('Failed to delete', 'error');
  }
}

// ── Toast ────────────────────────────────────────────────────

function showToast(message: string, type: 'success' | 'error') {
  const container = document.getElementById('toast-container')!;
  const toast = document.createElement('div');
  toast.className = `toast ${type}`;
  toast.innerHTML = `<span class="toast-dot"></span>${escapeHtml(message)}`;
  container.appendChild(toast);
  setTimeout(() => toast.remove(), 3500);
}

// ── Utilities ────────────────────────────────────────────────

function escapeHtml(str: string): string {
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// ── Init ─────────────────────────────────────────────────────

async function init() {
  // Auth guard
  const user = await getUser();
  if (!user) {
    window.location.href = '/login.html';
    return;
  }

  // Populate user info in sidebar
  const emailEl = document.getElementById('user-email');
  const avatarEl = document.getElementById('user-avatar');
  if (emailEl) emailEl.textContent = user.email;
  if (avatarEl) {
    const name = user.name || user.email;
    avatarEl.textContent = name.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);
  }

  // Load data
  await loadFollowups();

  // Auth state listener (logout detection)
  onAuthChange((event) => {
    if (event === AUTH_EVENTS.LOGOUT) {
      window.location.href = '/login.html';
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  init();

  // Toolbar event listeners
  document.getElementById('search-input')?.addEventListener('input', () => applyFilters());
  document.getElementById('filter-status')?.addEventListener('change', () => applyFilters());
  document.getElementById('filter-priority')?.addEventListener('change', () => applyFilters());

  // New follow-up buttons
  document.getElementById('new-btn')?.addEventListener('click', () => openModal());
  document.getElementById('empty-add-btn')?.addEventListener('click', () => openModal());

  // Modal controls
  document.getElementById('modal-close')?.addEventListener('click', closeModal);
  document.getElementById('modal-cancel')?.addEventListener('click', closeModal);
  document.getElementById('modal-overlay')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeModal();
  });
  document.getElementById('modal-save')?.addEventListener('click', saveFollowup);

  // Delete confirm controls
  document.getElementById('confirm-cancel')?.addEventListener('click', closeConfirm);
  document.getElementById('confirm-delete')?.addEventListener('click', deleteFollowup);
  document.getElementById('confirm-dialog')?.addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeConfirm();
  });

  // Table row delegation for edit/delete
  document.getElementById('followups-tbody')?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    const btn = target.closest('button') as HTMLButtonElement | null;
    if (!btn) return;
    e.stopPropagation();

    const id = parseInt(btn.dataset.id ?? '', 10);
    if (!id) return;

    if (btn.classList.contains('edit-btn')) {
      const followup = allFollowups.find(f => f.id === id);
      if (followup) openModal(followup);
    } else if (btn.classList.contains('delete-btn')) {
      openConfirm(id);
    }
  });

  // Row click to edit (not on button cells)
  document.getElementById('followups-tbody')?.addEventListener('click', (e) => {
    const target = e.target as HTMLElement;
    if (target.closest('button')) return;
    const row = target.closest('tr') as HTMLTableRowElement | null;
    if (!row) return;
    const id = parseInt(row.dataset.id ?? '', 10);
    if (!id) return;
    const followup = allFollowups.find(f => f.id === id);
    if (followup) openModal(followup);
  });

  // Logout buttons
  const handleLogout = async () => {
    await logout();
    window.location.href = '/login.html';
  };
  document.getElementById('logout-btn')?.addEventListener('click', handleLogout);
  document.getElementById('mobile-logout')?.addEventListener('click', handleLogout);

  // Keyboard shortcuts
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeModal();
      closeConfirm();
    }
  });
});
