'use strict';

const btOriginalCan = can;
can = action => {
  if (['corteCaja', 'aprobarTransferencia'].includes(action) && ['ventas_g', 'ventas_t'].includes(BT.user?.role)) {
    return BT.pages.includes('caja');
  }
  return btOriginalCan(action);
};

(() => {
  const button = document.createElement('button');
  button.type = 'button';
  button.className = 'secondary';
  button.textContent = 'Mi cuenta';
  document.querySelector('#avatarEl').after(button);

  const dialog = document.createElement('dialog');
  dialog.innerHTML = `
    <form>
      <h2></h2>
      <label>Usuario <input name="username" autocomplete="username"></label>
      <label>Contraseña actual <input name="currentPassword" type="password" autocomplete="current-password"></label>
      <label>Contraseña nueva <input name="password" type="password" autocomplete="new-password" minlength="12"></label>
      <label>Confirma la contraseña nueva <input name="confirmation" type="password" autocomplete="new-password"></label>
      <p role="status"></p>
      <button type="submit">Guardar</button>
      <button type="button" class="secondary">Cerrar</button>
    </form>`;
  document.body.append(dialog);
  const form = dialog.querySelector('form');
  const {username, currentPassword, password, confirmation} = form.elements;
  const status = dialog.querySelector('[role=status]');
  const save = form.querySelector('[type=submit]');
  const cancel = form.querySelector('[type=button]');
  let invitation;
  const encoder = new TextEncoder();
  const messages = {
    'Current password incorrect': 'La contraseña actual es incorrecta.',
    'Invalid or expired invitation': 'El enlace venció o ya se usó.',
    'Invalid username': 'Usa de 3 a 100 caracteres en minúscula, números, puntos, guiones o guiones bajos. Empieza con una letra o número.',
    'No account changes': 'Escribe un nuevo usuario o una nueva contraseña.',
  };

  function show(code) {
    invitation = code;
    form.reset();
    status.textContent = '';
    dialog.querySelector('h2').textContent = code ? 'Activa tu cuenta' : 'Mi cuenta';
    username.closest('label').hidden = currentPassword.closest('label').hidden = Boolean(code);
    username.required = currentPassword.required = !code;
    password.required = Boolean(code);
    username.value = code ? '' : BT.user.username;
    dialog.showModal();
  }

  button.onclick = () => show();
  cancel.onclick = () => dialog.close();
  dialog.addEventListener('close', () => form.reset());
  dialog.addEventListener('cancel', event => { if (save.disabled) event.preventDefault(); });
  form.onsubmit = async event => {
    event.preventDefault();
    if (save.disabled) return;
    if (password.value !== confirmation.value) {
      status.textContent = 'Las contraseñas no coinciden.';
      return;
    }
    const length = encoder.encode(password.value).length;
    if (length && (length < 12 || length > 72)) {
      status.textContent = 'Usa una contraseña de 12 a 72 bytes.';
      return;
    }
    save.disabled = cancel.disabled = true;
    status.textContent = '';
    try {
      BT.csrf = (await BT.request('csrf')).csrf;
      if (invitation) {
        const result = await BT.request('account.activate', {invitation, password: password.value});
        dialog.close();
        if (BT.user) {
          toast('Cuenta activada. Tu usuario es ' + result.username + '.');
        } else {
          document.getElementById('username').value = result.username;
          toast('Cuenta activada. Ingresa con tu nueva contraseña.');
        }
      } else {
        const updatedUsername = username.value.trim();
        await BT.request('account.update', {
          username: updatedUsername, currentPassword: currentPassword.value, password: password.value,
        });
        dialog.close();
        BT.lock();
        document.getElementById('username').value = updatedUsername;
        toast('Cuenta actualizada. Vuelve a iniciar sesión.');
      }
    } catch (error) {
      status.textContent = messages[error.detail] ||
        (error.status === 409 ? 'Ese nombre de usuario ya está ocupado.' : error.message);
    } finally {
      save.disabled = cancel.disabled = false;
    }
  };

  if (location.hash.startsWith('#activar=')) {
    const code = location.hash.slice('#activar='.length);
    history.replaceState(null, '', location.pathname + location.search);
    show(code);
  }
})();
