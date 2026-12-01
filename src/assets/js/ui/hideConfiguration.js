// As configurações avançadas aparecem após 5 cliques no ícone da ferramenta
function initSecretSettings() {
  const toolIcons = document.querySelectorAll('.tool-icon');
  const settingsButtons = document.querySelectorAll('.settings-trigger');
  let clickCount = 0;
  let clickTimeout;

  if (toolIcons.length === 0 || settingsButtons.length === 0) return;

  toolIcons.forEach(icon => icon.addEventListener('click', () => {
    clickCount++;

    clearTimeout(clickTimeout);
    clickTimeout = setTimeout(() => {
      clickCount = 0;
    }, 2000);

    if (clickCount === 5) {
      settingsButtons.forEach(button => button.classList.remove('d-none'));
      clickCount = 0;

      icon.style.transform = 'scale(1.2)';
      setTimeout(() => {
        icon.style.transform = 'scale(1)';
      }, 200);
    }
  }));
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', initSecretSettings);
} else {
  initSecretSettings();
}
