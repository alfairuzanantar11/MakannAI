/* ---- Load seller accounts from /api/sellers ---- */
window.loadSellerAccounts = async function() {
    const tbody = document.getElementById('seller-accounts-body');
    if (!tbody) return;
    try {
        const res = await fetch('/api/sellers', { credentials: 'same-origin' });
        if (res.status === 401) {
            localStorage.removeItem('makan_user');
            window.location.href = 'login.html';
            return;
        }
        const payload = await res.json();
        if (!res.ok || !payload.ok) {
            tbody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-red-400 text-sm">${payload.error || 'Failed to load seller accounts.'}</td></tr>`;
            return;
        }

        const sellers = payload.sellers || [];
        if (sellers.length === 0) {
            tbody.innerHTML = '<tr><td colspan="5" class="p-6 text-center text-gray-500 text-sm">No seller accounts found.</td></tr>';
            return;
        }

        const currentUser = JSON.parse(localStorage.getItem('makan_user') || '{}');
        tbody.innerHTML = '';
        sellers.forEach(data => {
            const isCurrentUser = currentUser.email && currentUser.email.toLowerCase() === (data.email || '').toLowerCase();
            const date = data.createdAt ? new Date(data.createdAt).toLocaleDateString('en-US') : '—';
            tbody.innerHTML += `
                <tr class="seller-account-row">
                    <td class="p-3 text-sm font-semibold text-white" data-label="Name">
                        ${data.name || '—'}
                        ${isCurrentUser ? '<span class="seller-you-badge">YOU</span>' : ''}
                    </td>
                    <td class="p-3 text-sm text-orange-400 font-medium" data-label="Email">${data.email || '—'}</td>
                    <td class="p-3" data-label="Password">
                        <span class="text-xs text-gray-400" title="Protected on server">••••••••</span>
                    </td>
                    <td class="p-3 text-xs text-gray-500" data-label="Created">${date}</td>
                    <td class="p-3 text-right" data-label="Status"><span class="seller-active-badge">Active</span></td>
                </tr>`;
        });
    } catch (err) {
        tbody.innerHTML = `<tr><td colspan="5" class="p-6 text-center text-red-400 text-sm">Error loading seller accounts: ${err.message}</td></tr>`;
    }
};

/* ---- Create new seller account via /api/sellers ---- */
window.createSellerAccount = async function() {
    const name     = document.getElementById('new-seller-name').value.trim();
    const prefix   = document.getElementById('new-seller-email-prefix').value.trim().toLowerCase();
    const password = document.getElementById('new-seller-password').value;
    const btn      = document.getElementById('create-seller-btn');

    const email = prefix + '@admin.com';

    if (!name) { showSellerMsg('❌ Please enter a full name.', 'error'); return; }
    if (!prefix) { showSellerMsg('❌ Please enter an email prefix.', 'error'); return; }
    if (password.length < 6) { showSellerMsg('❌ Password must be at least 6 characters.', 'error'); return; }
    if (!/^[a-zA-Z0-9._+-]+$/.test(prefix)) {
        showSellerMsg('❌ Email prefix contains invalid characters.', 'error');
        return;
    }

    btn.disabled  = true;
    btn.innerHTML = '<span class="seller-spinner-inline"></span> Creating...';

    try {
        const res = await fetch('/api/sellers', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, prefix, email, password })
        });
        const data = await res.json();

        if (!res.ok || !data.ok) {
            showSellerMsg('❌ ' + (data.error || 'Failed to create seller account.'), 'error');
            btn.innerHTML = 'Create Account';
            btn.disabled  = false;
            return;
        }

        showSellerMsg(`✅ Seller account "${name}" (${email}) created successfully!`, 'success');
        btn.innerHTML = 'Create Account';
        btn.disabled  = false;

        document.getElementById('new-seller-name').value         = '';
        document.getElementById('new-seller-email-prefix').value = '';
        document.getElementById('new-seller-password').value     = '';
        document.getElementById('seller-email-preview').textContent = 'yourname@admin.com';

        setTimeout(() => {
            window.loadSellerAccounts();
            window.closeAddSellerModal();
        }, 1000);

    } catch (err) {
        showSellerMsg(`❌ Error: ${err.message}`, 'error');
        btn.innerHTML = 'Create Account';
        btn.disabled  = false;
    }
};

function showSellerMsg(msg, type) {
    const el = document.getElementById('add-seller-msg');
    el.textContent  = msg;
    el.style.display = 'block';
    if (type === 'error') {
        el.style.background = 'rgba(239,68,68,0.1)';
        el.style.border     = '1px solid rgba(239,68,68,0.3)';
        el.style.color      = '#f87171';
    } else {
        el.style.background = 'rgba(34,197,94,0.1)';
        el.style.border     = '1px solid rgba(34,197,94,0.3)';
        el.style.color      = '#4ade80';
    }
}

window.loadSellerAccounts();

function openAddSellerModal() {
    document.getElementById('addSellerModal').classList.remove('hidden');
    document.getElementById('add-seller-msg').style.display = 'none';
}
function closeAddSellerModal() {
    document.getElementById('addSellerModal').classList.add('hidden');
}
function updateSellerEmailPreview() {
    const prefix = document.getElementById('new-seller-email-prefix').value.trim();
    document.getElementById('seller-email-preview').textContent = (prefix || 'yourname') + '@admin.com';
}
function togglePwSeller() {
    const inp = document.getElementById('new-seller-password');
    const btn = document.getElementById('seller-pw-toggle');
    inp.type = inp.type === 'password' ? 'text' : 'password';
    btn.textContent = inp.type === 'password' ? '👁️' : '🙈';
}
document.getElementById('addSellerModal').addEventListener('click', function(e) {
    if (e.target === this) closeAddSellerModal();
});

/* ── Dashboard greeting (time-based) ──────────────────────── */
(function() {
    const hour = new Date().getHours();
    let greeting = 'Good evening';
    if (hour < 12)      greeting = 'Good morning';
    else if (hour < 17) greeting = 'Good afternoon';

    const user = window.currentUser;
    const name = user && user.name ? ', ' + user.name.split(' ')[0] : '';
    const el = document.getElementById('dashboard-greeting');
    if (el) el.textContent = greeting + name + '! 👋';

    // Also set nav username
    const nav = document.getElementById('seller-nav-username');
    if (nav && user && user.name) nav.textContent = user.name;
})();

document.addEventListener("DOMContentLoaded", () => {
    const themeBtn = document.querySelector("[data-theme-toggle]");
    const langBtn = document.querySelector("[data-lang-toggle]");
    if (themeBtn) themeBtn.addEventListener("click", () => MakanPrefs.toggleTheme());
    if (langBtn) langBtn.addEventListener("click", () => MakanPrefs.toggleLang());

    const ordersSearch = document.getElementById("orders-search-input");
    if (ordersSearch) ordersSearch.addEventListener("input", (e) => window.handleOrdersSearch?.(e.target.value));

    const editMenuForm = document.getElementById("editMenuForm");
    if (editMenuForm) {
        editMenuForm.addEventListener("submit", (e) => {
            e.preventDefault();
            window.saveEditedMenu?.();
        });
    }

    const editMenuModal = document.getElementById("editMenuModal");
    if (editMenuModal) {
        editMenuModal.addEventListener("click", (e) => {
            if (e.target === editMenuModal) window.closeEditMenuModal?.();
        });
    }

    const receiptModal = document.getElementById("receiptModal");
    if (receiptModal) {
        receiptModal.addEventListener("click", (e) => {
            if (e.target === receiptModal) window.closeReceiptModal?.();
        });
    }

    const chatInboxPanel = document.getElementById("chatInboxPanel");
    if (chatInboxPanel) {
        chatInboxPanel.addEventListener("click", (e) => window.closeChatInboxOnBg?.(e));
    }

    const inboxSearch = document.getElementById("inboxSearchInput");
    if (inboxSearch) inboxSearch.addEventListener("input", (e) => window.setInboxSearch?.(e.target.value));

    const inboxChatInput = document.getElementById("inboxChatInput");
    if (inboxChatInput) {
        inboxChatInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") window.sendInboxReply?.();
        });
    }

    const sellerPrefix = document.getElementById("new-seller-email-prefix");
    if (sellerPrefix) sellerPrefix.addEventListener("input", () => updateSellerEmailPreview());

    document.addEventListener("click", (e) => {
        const el = e.target.closest("[data-seller-action]");
        if (!el) return;
        const action = el.getAttribute("data-seller-action");
        if (action === "open-chat-inbox") window.openChatInbox?.();
        else if (action === "logout") window.handleLogout?.();
        else if (action === "toggle-modal") window.toggleModal?.();
        else if (action === "set-orders-filter") window.setOrdersFilter?.(el.getAttribute("data-filter"));
        else if (action === "clear-orders-search") window.clearOrdersSearch?.();
        else if (action === "open-add-seller") openAddSellerModal();
        else if (action === "refresh-chat-inbox") window.refreshChatInbox?.();
        else if (action === "save-new-menu") window.saveNewMenu?.();
        else if (action === "close-edit-menu") window.closeEditMenuModal?.();
        else if (action === "close-tracker") window.closeTrackerModal?.();
        else if (action === "close-chat-modal") window.closeChatModal?.();
        else if (action === "close-receipt") window.closeReceiptModal?.();
        else if (action === "print-receipt") window.printReceipt?.();
        else if (action === "close-chat-inbox") window.closeChatInbox?.();
        else if (action === "set-inbox-filter") window.setInboxFilter?.(el.getAttribute("data-f"));
        else if (action === "mark-all-inbox-read") window.markAllInboxRead?.();
        else if (action === "close-inbox-detail") window.closeInboxDetail?.();
        else if (action === "send-inbox-reply") window.sendInboxReply?.();
        else if (action === "close-add-seller") closeAddSellerModal();
        else if (action === "toggle-pw-seller") togglePwSeller();
        else if (action === "create-seller") window.createSellerAccount?.();
    });
});
