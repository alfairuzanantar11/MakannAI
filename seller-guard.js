(function() {
    const saved = localStorage.getItem('makan_user');
    if (!saved) {
        window.location.href = 'login.html';
    } else {
        try {
            const user = JSON.parse(saved);
            if (user.role !== 'seller' && !user.email.toLowerCase().endsWith('@admin.com')) {
                window.location.href = 'index.html';
            } else {
                window.currentUser = user;
            }
        } catch(e) {
            localStorage.removeItem('makan_user');
            window.location.href = 'login.html';
        }
    }
})();
