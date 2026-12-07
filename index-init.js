function setQuery(val) {
    const input = document.getElementById("chat-input");
    if (!input) return;
    input.value = val.split(" ")[1].toLowerCase();
    window.sendMessage();
}
window.setQuery = setQuery;

document.addEventListener("DOMContentLoaded", () => {
    const chatWin = document.getElementById("chat-window");
    const nav = document.querySelector(".nav-container");
    if (chatWin && nav) {
        chatWin.addEventListener("scroll", () => {
            if (chatWin.scrollTop > 12) {
                nav.classList.add("scrolled");
            } else {
                nav.classList.remove("scrolled");
            }
        }, { passive: true });
    }

    const themeBtn = document.querySelector("[data-theme-toggle]");
    const langBtn = document.querySelector("[data-lang-toggle]");
    if (themeBtn) themeBtn.addEventListener("click", () => MakanPrefs.toggleTheme());
    if (langBtn) langBtn.addEventListener("click", () => MakanPrefs.toggleLang());

    const cartDrawer = document.getElementById("cart-drawer");
    if (cartDrawer) {
        cartDrawer.addEventListener("click", (e) => {
            if (e.target === cartDrawer) window.closeCartDrawer?.();
        });
    }

    const chatInput = document.getElementById("chat-input");
    if (chatInput) {
        chatInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") window.sendMessage?.();
        });
    }

    const buyerChatInput = document.getElementById("buyerChatInput");
    if (buyerChatInput) {
        buyerChatInput.addEventListener("keypress", (e) => {
            if (e.key === "Enter") window.sendBuyerChat?.();
        });
    }

    document.addEventListener("click", (e) => {
        const el = e.target.closest("[data-index-action]");
        if (!el) return;
        const action = el.getAttribute("data-index-action");
        if (action === "track") {
            if (window.trackLatestOrderInChat) window.trackLatestOrderInChat();
            else window.trackLatestOrder?.();
        } else if (action === "history") {
            window.showHistory?.();
        } else if (action === "open-chat") {
            window.openBuyerChatLatest?.();
        } else if (action === "view-cart") {
            window.viewCart?.();
        } else if (action === "logout") {
            window.handleLogout?.();
        } else if (action === "set-query") {
            setQuery(el.getAttribute("data-query") || "");
        } else if (action === "send-message") {
            window.sendMessage?.();
        } else if (action === "clear-cart") {
            window.clearCart?.();
        } else if (action === "close-cart") {
            window.closeCartDrawer?.();
        } else if (action === "continue-shopping") {
            window.closeCartDrawer?.();
            setQuery("📖 Menu");
        } else if (action === "checkout") {
            window.startCheckout?.();
        } else if (action === "close-buyer-chat") {
            window.closeBuyerChat?.();
        } else if (action === "send-buyer-chat") {
            window.sendBuyerChat?.();
        }
    });
});
