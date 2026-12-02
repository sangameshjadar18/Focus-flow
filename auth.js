/* FocusFlow local demo authentication. This is for a same-browser hackathon demo, not production security. */
(() => {
  const USERS_KEY = 'focusflow-local-users';
  const SESSION_KEY = 'focusflow-local-session';
  const getUsers = () => { try { return JSON.parse(localStorage.getItem(USERS_KEY) || '[]'); } catch { return []; } };
  const setUsers = users => localStorage.setItem(USERS_KEY, JSON.stringify(users));
  const normalizeMobile = value => value.replace(/\D/g, '').slice(0, 10);
  async function hashPassword(password) {
    if (window.crypto && crypto.subtle) {
      const bytes = new TextEncoder().encode(password);
      const digest = await crypto.subtle.digest('SHA-256', bytes);
      return Array.from(new Uint8Array(digest)).map(b => b.toString(16).padStart(2, '0')).join('');
    }
    // Fallback for older/non-secure browser contexts; still only a local demo.
    return btoa(unescape(encodeURIComponent(password)));
  }
  const showMessage = (form, message, ok = false) => {
    let box = form.querySelector('.auth-message');
    if (!box) { box = document.createElement('p'); box.className = 'auth-message'; box.style.cssText = 'margin-top:12px;font-weight:600'; form.appendChild(box); }
    box.textContent = message;
    box.style.color = ok ? '#15945b' : '#d04444';
  };
  document.addEventListener('DOMContentLoaded', () => {
    ['login-mobile', 'reg-mobile'].forEach(id => {
      const field = document.getElementById(id);
      if (!field) return;
      field.addEventListener('input', () => {
        field.value = field.value.replace(/\\D/g, '').slice(0, 10);
      });
    });
    const page = location.pathname.split('/').pop() || 'index.html';
    const protectedPages = ['dashboard.html', 'tasks.html', 'planner.html', 'pomodoro.html', 'analytics.html', 'settings.html'];
    const session = (() => { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; } })();
    const users = getUsers();
    if (protectedPages.includes(page) && !session) { location.replace('login.html'); return; }
    if ((page === 'login.html' || page === 'register.html') && session) { location.replace('dashboard.html'); return; }

    const activeUser = users.find(item => item.mobile === session?.mobile);
    if (session && activeUser) {
      document.querySelectorAll('[data-student-name]').forEach(el => el.textContent = activeUser.name);
      document.querySelectorAll('[data-student-mobile]').forEach(el => el.textContent = activeUser.mobile);
      document.querySelectorAll('[data-student-initials]').forEach(el => { const parts = activeUser.name.trim().split(/\s+/); el.textContent = parts.slice(0, 2).map(part => part[0]).join('').toUpperCase() || '🎓'; });
    }
    document.querySelectorAll('.profile').forEach(profile => {
      const user = activeUser;
      if (session && user) {
        const strong = profile.querySelector('strong'); if (strong) strong.textContent = user.name;
        const small = profile.querySelector('small'); if (small) small.textContent = user.mobile;
      }
    });
    if (session && protectedPages.includes(page)) {
      const sidebar = document.querySelector('.sidebar-bottom');
      if (sidebar && !document.getElementById('logout-link')) {
        const link = document.createElement('a'); link.id = 'logout-link'; link.href = '#'; link.className = 'nav-link'; link.textContent = '↪ Logout';
        link.addEventListener('click', event => { event.preventDefault(); localStorage.removeItem(SESSION_KEY); location.href = 'login.html'; });
        sidebar.prepend(link);
      }
    }

    const registerForm = document.getElementById('register-form');
    if (registerForm) registerForm.addEventListener('submit', async event => {
      event.preventDefault();
      const name = document.getElementById('reg-name').value.trim();
      const mobile = normalizeMobile(document.getElementById('reg-mobile').value.trim());
      const password = document.getElementById('reg-password').value;
      const confirm = document.getElementById('reg-confirm-password').value;
      if (!/^\d{10}$/.test(mobile)) return showMessage(registerForm, 'Please enter exactly 10 digits for your mobile number.');
      if (password.length < 6) return showMessage(registerForm, 'Password must contain at least 6 characters.');
      if (password !== confirm) return showMessage(registerForm, 'Passwords do not match.');
      const currentUsers = getUsers();
      if (currentUsers.some(user => user.mobile === mobile)) return showMessage(registerForm, 'This mobile number is already registered. Please login.');
      currentUsers.push({ name, mobile, passwordHash: await hashPassword(password), createdAt: new Date().toISOString() });
      setUsers(currentUsers);
      showMessage(registerForm, 'Registration successful! Redirecting to login...', true);
      setTimeout(() => location.href = 'login.html', 900);
    });

    const resetForm = document.getElementById('reset-password-form');
    if (resetForm) resetForm.addEventListener('submit', async event => {
      event.preventDefault();
      const mobile = normalizeMobile(document.getElementById('reset-mobile').value.trim());
      const password = document.getElementById('reset-password').value;
      const confirm = document.getElementById('reset-confirm-password').value;
      if (!/^(\+?91)?[6-9]\d{9}$/.test(mobile)) return showMessage(resetForm, 'Please enter the registered Indian mobile number.');
      if (password.length < 6) return showMessage(resetForm, 'Password must contain at least 6 characters.');
      if (password !== confirm) return showMessage(resetForm, 'Passwords do not match.');
      const currentUsers = getUsers();
      const user = currentUsers.find(item => item.mobile === mobile);
      if (!user) return showMessage(resetForm, 'No account found with this mobile number.');
      user.passwordHash = await hashPassword(password);
      setUsers(currentUsers);
      showMessage(resetForm, 'Password updated. You can now login with your new password.', true);
      setTimeout(() => location.href = 'login.html', 1200);
    });

    const loginForm = document.getElementById('login-form');
    if (loginForm) loginForm.addEventListener('submit', async event => {
      event.preventDefault();
      const mobileInput = document.getElementById('login-mobile');
      const mobile = normalizeMobile(mobileInput.value);
      if (!/^\d{10}$/.test(mobile)) return showMessage(loginForm, 'Please enter exactly 10 digits for your mobile number.');
      const password = document.getElementById('login-password').value;
      const user = getUsers().find(item => item.mobile === mobile);
      if (!user || user.passwordHash !== await hashPassword(password)) return showMessage(loginForm, 'Incorrect mobile number or password. Please try again.');
      localStorage.setItem(SESSION_KEY, JSON.stringify({ mobile: user.mobile, loggedInAt: new Date().toISOString() }));
      showMessage(loginForm, 'Login successful! Opening your dashboard...', true);
      setTimeout(() => location.href = 'dashboard.html', 600);
    });
  });
})();
