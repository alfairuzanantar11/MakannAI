(async function verifyExistingSession() {
    const tryLocalSession = () => {
        try {
            const saved = localStorage.getItem('makan_user');
            if (!saved) return;
            const user = JSON.parse(saved);
            if (user && user.email) {
                window.location.href = (user.role === 'seller') ? 'seller.html' : 'index.html';
            }
        } catch (_) {
            localStorage.removeItem('makan_user');
        }
    };

    try {
        const res = await fetch('/api/auth/session', { credentials: 'same-origin' });
        if (res.status === 404 || res.status === 405) {
            tryLocalSession();
            return;
        }
        if (res.ok) {
            const data = await res.json();
            if (data && data.ok && data.user) {
                localStorage.setItem('makan_user', JSON.stringify(data.user));
                window.location.href = (data.user.role === 'seller') ? 'seller.html' : 'index.html';
                return;
            }
        }
        if (res.status === 401) {
            localStorage.removeItem('makan_user');
        }
    } catch (e) {
        tryLocalSession();
    }
})();

/* =====================================================
   HELPERS
===================================================== */
let currentTab = 'login';

function getRoleFromEmail(email) {
    return email.trim().toLowerCase().endsWith('@admin.com') ? 'seller' : 'buyer';
}

function redirectByRole(role) {
    window.location.href = (role === 'seller') ? 'seller.html' : 'index.html';
}

/* =====================================================
   UI — ROLE HINT BADGE
===================================================== */
function detectRoleFromEmail(email, formContext) {
    const hintEl = document.getElementById('role-hint');
    const hintIcon = document.getElementById('role-hint-icon');
    const hintText = document.getElementById('role-hint-text');

    if (formContext === 'register') {
        const isSeller = email.trim().toLowerCase().endsWith('@admin.com');
        document.getElementById('buyer-register-fields').style.display = isSeller ? 'none' : 'block';
        document.getElementById('seller-register-block').style.display = isSeller ? 'block' : 'none';
    }

    if (!email || !email.includes('@')) {
        hintEl.style.display = 'none';
        return;
    }

    const role = getRoleFromEmail(email);
    hintEl.className = 'role-hint ' + role;

    if (role === 'seller') {
        hintIcon.textContent = '🍳';
        hintText.textContent = 'Seller account detected — you\'ll be directed to the Seller Dashboard';
    } else {
        hintIcon.textContent = '🛍️';
        hintText.textContent = 'Buyer account — you\'ll be directed to the main ordering page';
    }
    hintEl.style.display = 'flex';
}

/* =====================================================
   UI — TAB SWITCHER (with slide animation)
===================================================== */
function switchTab(tab) {
    currentTab = tab;
    document.getElementById('tab-login').classList.toggle('active', tab === 'login');
    document.getElementById('tab-register').classList.toggle('active', tab === 'register');

    const loginForm = document.getElementById('login-form');
    const registerForm = document.getElementById('register-form');

    if (tab === 'login') {
        registerForm.classList.add('hidden');
        loginForm.classList.remove('hidden');
        loginForm.classList.add('slide-in');
        setTimeout(() => loginForm.classList.remove('slide-in'), 300);
    } else {
        loginForm.classList.add('hidden');
        registerForm.classList.remove('hidden');
        registerForm.classList.add('slide-in');
        setTimeout(() => registerForm.classList.remove('slide-in'), 300);
    }

    document.getElementById('role-hint').style.display = 'none';
    clearMessages();
}

/* =====================================================
   UI — PASSWORD TOGGLE (SVG eye icon)
===================================================== */
function togglePw(inputId, btn) {
    const input = document.getElementById(inputId);
    const isHidden = input.type === 'password';
    input.type = isHidden ? 'text' : 'password';
    const eyeOpen = btn.querySelector('.eye-open');
    const eyeShut = btn.querySelector('.eye-shut');
    if (eyeOpen && eyeShut) {
        eyeOpen.style.display = isHidden ? 'none' : 'block';
        eyeShut.style.display = isHidden ? 'block' : 'none';
    }
}

function clearMessages() {
    ['login-error', 'login-success', 'register-error', 'register-success'].forEach(id => {
        const el = document.getElementById(id);
        if (el) { el.style.display = 'none'; el.textContent = ''; }
    });
}

function showMsg(id, msg) {
    const el = document.getElementById(id);
    if (!el) return;
    el.textContent = msg;
    el.style.display = 'block';
}

function setLoading(btnId, loading, label) {
    const btn = document.getElementById(btnId);
    if (!btn) return;
    btn.disabled = loading;
    btn.innerHTML = loading
        ? '<span class="spinner"></span> Please wait...'
        : (label || 'Submit');
}

/* =====================================================
   FIRESTORE REST FALLBACK (when served via static server e.g. Live Server :5500)
===================================================== */
const FS_BASE_URL = 'https://firestore.googleapis.com/v1/projects/wad2026-b6c7c/databases/(default)/documents';

function parseFsDoc(doc) {
    if (!doc || !doc.name) return null;
    const parts = doc.name.split('/');
    const out = { id: parts[parts.length - 1] };
    const fields = doc.fields || {};
    for (const [k, fv] of Object.entries(fields)) {
        if ('stringValue' in fv) out[k] = fv.stringValue;
        else if ('booleanValue' in fv) out[k] = fv.booleanValue;
        else if ('integerValue' in fv) out[k] = Number(fv.integerValue);
        else if ('doubleValue' in fv) out[k] = Number(fv.doubleValue);
        else if ('timestampValue' in fv) out[k] = fv.timestampValue;
    }
    return out;
}

async function fsQueryUsers(fieldPath, value) {
    const res = await fetch(`${FS_BASE_URL}:runQuery`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
            structuredQuery: {
                from: [{ collectionId: 'users' }],
                where: {
                    fieldFilter: {
                        field: { fieldPath },
                        op: 'EQUAL',
                        value: { stringValue: value }
                    }
                }
            }
        })
    });
    if (!res.ok) throw new Error(`Firestore query failed (${res.status})`);
    const rows = await res.json();
    return (Array.isArray(rows) ? rows : []).filter(r => r.document).map(r => parseFsDoc(r.document));
}

async function fsAddUser(payload) {
    const fields = {};
    for (const [k, v] of Object.entries(payload)) {
        fields[k] = { stringValue: String(v) };
    }
    const res = await fetch(`${FS_BASE_URL}/users`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ fields })
    });
    if (!res.ok) throw new Error(`Firestore create failed (${res.status})`);
    return parseFsDoc(await res.json());
}

async function fallbackLogin(email, password, inferredRole) {
    const matches = await fsQueryUsers('email', email);
    if (matches.length === 0) {
        if (email === 'admin@admin.com' && password === 'admin') {
            const sellers = await fsQueryUsers('role', 'seller');
            if (sellers.length === 0) {
                const created = await fsAddUser({
                    name: 'Admin Utama',
                    email: 'admin@admin.com',
                    password: 'admin',
                    role: 'seller',
                    createdAt: new Date().toISOString()
                });
                return { ok: true, user: { id: created.id, name: created.name, email: created.email, role: 'seller' } };
            }
        }
        return {
            ok: false,
            error: inferredRole === 'seller'
                ? 'Seller account not found. Please contact the administrator.'
                : 'Account not found. Please click "Create Account" to sign up.'
        };
    }
    const userDoc = matches[0];
    if (userDoc.password !== password) {
        return { ok: false, error: 'Incorrect password. Please try again.' };
    }
    return {
        ok: true,
        user: {
            id: userDoc.id,
            name: userDoc.name || email.split('@')[0],
            email: userDoc.email,
            role: userDoc.role || inferredRole
        }
    };
}

async function fallbackRegister(name, email, password) {
    const existing = await fsQueryUsers('email', email);
    if (existing.length > 0) {
        return { ok: false, error: 'This email is already registered. Please Sign In.' };
    }
    const created = await fsAddUser({
        name,
        email,
        password,
        role: 'buyer',
        createdAt: new Date().toISOString()
    });
    return { ok: true, user: { id: created.id, name, email, role: 'buyer' } };
}

/* =====================================================
   LOGIN — Cookie-based Session Authentication (/api/auth/login)
===================================================== */
async function handleLogin(e) {
    e.preventDefault();
    clearMessages();

    const email = document.getElementById('login-email').value.trim().toLowerCase();
    const password = document.getElementById('login-password').value;
    const role = getRoleFromEmail(email);

    setLoading('login-btn', true, 'Sign In');

    try {
        let data;
        const res = await fetch('/api/auth/login', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ email, password })
        });

        if (res.status === 404 || res.status === 405) {
            data = await fallbackLogin(email, password, role);
        } else {
            data = await res.json();
            if (!res.ok) data.ok = false;
        }

        if (!data || !data.ok) {
            setLoading('login-btn', false, 'Sign In');
            showMsg('login-error', '❌ ' + ((data && data.error) || 'Login failed.'));
            return;
        }

        const sessionUser = data.user;
        localStorage.setItem('makan_user', JSON.stringify(sessionUser));

        const targetRole = sessionUser.role || role;
        showMsg('login-success', `✅ Login successful! Redirecting to ${targetRole === 'seller' ? 'Seller Dashboard' : 'Menu'}...`);
        setTimeout(() => redirectByRole(targetRole), 600);

    } catch (err) {
        setLoading('login-btn', false, 'Sign In');
        showMsg('login-error', `❌ Error: ${err.message}`);
    }
}

/* =====================================================
   REGISTER — Creates Buyer Account & Sets Session Cookie
===================================================== */
async function handleRegister(e) {
    e.preventDefault();
    clearMessages();

    const name = document.getElementById('reg-name').value.trim();
    const email = document.getElementById('reg-email').value.trim().toLowerCase();
    const password = document.getElementById('reg-password').value;
    const confirm = document.getElementById('reg-confirm').value;
    const role = getRoleFromEmail(email);

    // Block seller registration on public login page
    if (role === 'seller') {
        showMsg('register-error', '🔒 Seller accounts (@admin.com) can only be created from inside the Seller Dashboard.');
        return;
    }

    if (!name) {
        showMsg('register-error', '❌ Please enter your full name.');
        return;
    }
    if (!email || !email.includes('@')) {
        showMsg('register-error', '❌ Please enter a valid email address.');
        return;
    }
    if (password.length < 6) {
        showMsg('register-error', '❌ Password minimal 6 karakter.');
        return;
    }
    if (password !== confirm) {
        showMsg('register-error', '❌ Password and Confirm Password do not match.');
        return;
    }

    setLoading('register-btn', true, 'Create Account');

    try {
        let data;
        const res = await fetch('/api/auth/register', {
            method: 'POST',
            credentials: 'same-origin',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ name, email, password })
        });

        if (res.status === 404 || res.status === 405) {
            data = await fallbackRegister(name, email, password);
        } else {
            data = await res.json();
            if (!res.ok) data.ok = false;
        }

        if (!data || !data.ok) {
            setLoading('register-btn', false, 'Create Account');
            showMsg('register-error', '❌ ' + ((data && data.error) || 'Registration failed.'));
            return;
        }

        localStorage.setItem('makan_user', JSON.stringify(data.user));
        showMsg('register-success', '✅ Account created! Redirecting...');
        setTimeout(() => redirectByRole('buyer'), 700);

    } catch (err) {
        setLoading('register-btn', false, 'Create Account');
        showMsg('register-error', `❌ Error: ${err.message}`);
    }
}

// Expose globals
window.handleLogin = handleLogin;
window.handleRegister = handleRegister;
window.detectRoleFromEmail = detectRoleFromEmail;
window.switchTab = switchTab;
window.togglePw = togglePw;

document.addEventListener("DOMContentLoaded", () => {
    const themeBtn = document.querySelector("[data-theme-toggle]");
    const langBtn = document.querySelector("[data-lang-toggle]");
    if (themeBtn) themeBtn.addEventListener("click", () => MakanPrefs.toggleTheme());
    if (langBtn) langBtn.addEventListener("click", () => MakanPrefs.toggleLang());

    const tabLogin = document.getElementById("tab-login");
    const tabRegister = document.getElementById("tab-register");
    if (tabLogin) tabLogin.addEventListener("click", () => switchTab("login"));
    if (tabRegister) tabRegister.addEventListener("click", () => switchTab("register"));

    const loginForm = document.getElementById("login-form");
    const registerForm = document.getElementById("register-form");
    if (loginForm) loginForm.addEventListener("submit", handleLogin);
    if (registerForm) registerForm.addEventListener("submit", handleRegister);

    const loginEmail = document.getElementById("login-email");
    const regEmail = document.getElementById("reg-email");
    if (loginEmail) loginEmail.addEventListener("input", (e) => detectRoleFromEmail(e.target.value, "login"));
    if (regEmail) regEmail.addEventListener("input", (e) => detectRoleFromEmail(e.target.value, "register"));

    document.querySelectorAll("[data-toggle-pw]").forEach(btn => {
        btn.addEventListener("click", () => togglePw(btn.getAttribute("data-toggle-pw"), btn));
    });
    document.querySelectorAll("[data-switch-tab]").forEach(el => {
        el.addEventListener("click", () => switchTab(el.getAttribute("data-switch-tab")));
    });
});
