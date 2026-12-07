(function() {
    const saved = localStorage.getItem('makan_user');
    if (!saved) {
        window.location.href = 'login.html';
    } else {
        try {
            window.currentUser = JSON.parse(saved);
        } catch (e) {
            localStorage.removeItem('makan_user');
            window.location.href = 'login.html';
        }
    }
})();
