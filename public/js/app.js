/* global SimpleWebAuthnBrowser */

const App = {
  currentView: null,
  installPrompt: null,

  views: ['setup', 'login', 'app', 'settings'],
  shellViews: ['app', 'settings'],

  show(viewName) {
    this.views.forEach((v) => {
      document.getElementById(`view-${v}`).classList.toggle('active', v === viewName);
    });
    document.getElementById('shell').classList.toggle('active', this.shellViews.includes(viewName));
    document.querySelectorAll('.nav-link').forEach((link) => {
      link.classList.toggle('active', link.dataset.view === viewName);
    });
    this.currentView = viewName;
  },

  navigate(viewName) {
    this.setDrawerOpen(false);
    if (viewName === this.currentView) return;
    this.show(viewName);
    if (viewName === 'settings') Settings.load();
  },

  setDrawerOpen(isOpen) {
    document.getElementById('drawer').hidden = !isOpen;
    document.getElementById('drawer-mask').hidden = !isOpen;
  },

  async checkStatus() {
    try {
      const res = await fetch('/api/status');
      const data = await res.json();

      sessionStorage.removeItem('cfReloaded');

      if (!data.setup) {
        this.show('setup');
        return;
      }

      // Check if we have a valid session
      const wakeRes = await fetch('/api/wake/targets');
      if (wakeRes.ok) {
        this.show('app');
        Wake.loadTargets();
      } else {
        this.show('login');
      }
    } catch (err) {
      // Network-level failure = Cloudflare Access session expired (see wake.js).
      // Reload once so Access can show its login instead of a dead app screen.
      if (err instanceof TypeError && navigator.onLine && !sessionStorage.getItem('cfReloaded')) {
        sessionStorage.setItem('cfReloaded', '1');
        location.reload();
        return;
      }
      sessionStorage.removeItem('cfReloaded');
      this.show('login');
    }
  },

  init() {
    // PWA install prompt
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      this.installPrompt = e;
      const banner = document.getElementById('install-banner');
      banner.style.display = 'block';
      banner.addEventListener('click', async () => {
        this.installPrompt.prompt();
        const result = await this.installPrompt.userChoice;
        if (result.outcome === 'accepted') {
          banner.style.display = 'none';
        }
        this.installPrompt = null;
      });
    });

    // Register service worker
    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js');
    }

    // Nav buttons
    document.querySelectorAll('.nav-link').forEach((link) => {
      link.addEventListener('click', () => this.navigate(link.dataset.view));
    });
    document.getElementById('btn-menu').addEventListener('click', () => this.setDrawerOpen(true));
    document.getElementById('btn-drawer-close').addEventListener('click', () => this.setDrawerOpen(false));
    document.getElementById('drawer-mask').addEventListener('click', () => this.setDrawerOpen(false));
    document.getElementById('btn-logout').addEventListener('click', async () => {
      await fetch('/api/auth/logout', { method: 'POST' });
      this.show('login');
    });

    this.checkStatus();
  },
};

document.addEventListener('DOMContentLoaded', () => App.init());
