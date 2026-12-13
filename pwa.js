(() => {
  if ('serviceWorker' in navigator && location.protocol === 'https:') {
    navigator.serviceWorker.register('/refugio-sw.js', { scope: '/' }).catch(() => {});
  }

  const guideLink = document.getElementById('refugio-install');
  const promptButton = document.getElementById('refugio-system-install');
  const status = document.getElementById('refugio-install-status');
  const installed = () => window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  if (guideLink && installed()) guideLink.hidden = true;
  if (!promptButton || !status) return;
  let pending = null;

  window.addEventListener('beforeinstallprompt', event => {
    event.preventDefault();
    pending = event;
    promptButton.hidden = installed();
  });

  promptButton.addEventListener('click', async () => {
    if (!pending) return;
    const event = pending;
    pending = null;
    promptButton.disabled = true;
    try {
      await event.prompt();
      const choice = await event.userChoice;
      status.textContent = choice.outcome === 'accepted'
        ? 'Confirma la instalación si Chrome te lo pide y busca «El Refugio» en la pantalla de inicio.'
        : 'Puedes volver a intentarlo con los pasos de abajo.';
    } catch {
      status.textContent = 'Sigue los pasos de abajo para instalarla desde Chrome.';
    } finally {
      promptButton.disabled = false;
      promptButton.hidden = !pending || installed();
    }
  });

  window.addEventListener('appinstalled', () => {
    pending = null;
    promptButton.hidden = true;
    status.textContent = 'El Refugio ya está instalado.';
  });
})();
