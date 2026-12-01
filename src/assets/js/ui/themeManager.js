// Gerenciador de Tema
class ThemeManager {
  constructor() {
    this.themeKey = 'pdf-unificado-theme';
    this.currentTheme = this.loadTheme();
    this.applyTheme(this.currentTheme);
  }

  loadTheme() {
    const savedTheme = localStorage.getItem(this.themeKey);
    if (savedTheme) {
      return savedTheme;
    }

    // Verifica a preferência do sistema
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }

    return 'light';
  }

  saveTheme(theme) {
    localStorage.setItem(this.themeKey, theme);
  }

  applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    document.body.setAttribute('data-theme', theme);
    this.currentTheme = theme;
    this.updateToggleIcon();
  }

  getSwalConfig(userConfig = {}) {
    const isDark = this.currentTheme === 'dark';

    const baseConfig = isDark ? {
      background: '#17242c',
      color: '#e7f0f4',
      confirmButtonColor: '#1d6f88',
      cancelButtonColor: '#4a6675'
    } : {
      background: '#ffffff',
      color: '#1b2a32',
      confirmButtonColor: '#1d6f88',
      cancelButtonColor: '#5f717b'
    };

    return { ...baseConfig, ...userConfig };
  }

  toggleTheme() {
    const newTheme = this.currentTheme === 'light' ? 'dark' : 'light';
    this.applyTheme(newTheme);
    this.saveTheme(newTheme);
  }

  setupToggleButton() {
    const toggleBtn = document.getElementById('themeToggle');
    if (toggleBtn) {
      toggleBtn.addEventListener('click', () => this.toggleTheme());
    }
  }

  updateToggleIcon() {
    const toggleBtn = document.getElementById('themeToggle');

    if (toggleBtn) {
      const label = this.currentTheme === 'dark' ? 'Usar tema claro' : 'Usar tema escuro';
      toggleBtn.setAttribute('aria-label', label);
      toggleBtn.title = label;
    }
  }
}

// Inicializa o tema imediatamente (antes do DOM estar pronto)
window.themeManager = new ThemeManager();

// Configura o botão de toggle quando o DOM estiver pronto
document.addEventListener('DOMContentLoaded', () => {
  window.themeManager.setupToggleButton();
});

// Função auxiliar global para usar Swal com tema automático
window.showThemedSwal = (config) => {
  if (window.themeManager) {
    return Swal.fire(window.themeManager.getSwalConfig(config));
  }
  return Swal.fire(config);
};
