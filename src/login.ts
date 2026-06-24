import {
  login,
  getUser,
  handleAuthCallback,
  requestPasswordRecovery,
  updateUser,
  AuthError,
  MissingIdentityError,
} from '@netlify/identity';

function showMessage(id: string, msg: string, type: 'success' | 'error' | 'info') {
  const el = document.getElementById(id);
  if (!el) return;
  el.textContent = msg;
  el.className = `message ${type}`;
  el.style.display = 'block';
}

function setLoading(btn: HTMLButtonElement, loading: boolean, text = 'Sign In') {
  if (loading) {
    btn.disabled = true;
    btn.innerHTML = `<span class="spinner"></span> Signing in...`;
  } else {
    btn.disabled = false;
    btn.textContent = text;
  }
}

async function init() {
  // Handle auth callbacks (email confirmation, password recovery)
  try {
    const result = await handleAuthCallback();
    if (result) {
      if (result.type === 'confirmation') {
        showMessage('message', 'Email confirmed! Redirecting to dashboard...', 'success');
        setTimeout(() => { window.location.href = '/dashboard.html'; }, 1200);
        document.getElementById('auth-card')?.classList.add('visible');
        return;
      }
      if (result.type === 'recovery') {
        const loginSection = document.getElementById('login-section');
        const resetSection = document.getElementById('reset-section');
        if (loginSection) loginSection.style.display = 'none';
        if (resetSection) resetSection.style.display = 'block';
        document.getElementById('auth-card')?.classList.add('visible');
        return;
      }
    }
  } catch {
    // normal page load — no callback
  }

  // Redirect if already logged in
  try {
    const user = await getUser();
    if (user) {
      window.location.href = '/dashboard.html';
      return;
    }
  } catch {
    // continue to show login form
  }

  document.getElementById('auth-card')?.classList.add('visible');
}

document.addEventListener('DOMContentLoaded', () => {
  init();

  // Password visibility toggle
  const toggleBtn = document.getElementById('toggle-pw') as HTMLButtonElement;
  const passwordInput = document.getElementById('password') as HTMLInputElement;
  if (toggleBtn && passwordInput) {
    toggleBtn.addEventListener('click', () => {
      const isPassword = passwordInput.type === 'password';
      passwordInput.type = isPassword ? 'text' : 'password';
      toggleBtn.innerHTML = isPassword
        ? `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94"/><path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19"/><line x1="1" y1="1" x2="23" y2="23"/></svg>`
        : `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`;
    });
  }

  // Login form submission
  const loginForm = document.getElementById('login-form') as HTMLFormElement;
  const loginBtn = document.getElementById('login-btn') as HTMLButtonElement;

  loginForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const email = (document.getElementById('email') as HTMLInputElement).value.trim();
    const password = (document.getElementById('password') as HTMLInputElement).value;

    if (!email || !password) {
      showMessage('message', 'Please fill in all fields.', 'error');
      return;
    }

    setLoading(loginBtn, true);
    try {
      await login(email, password);
      showMessage('message', 'Signed in! Redirecting...', 'success');
      setTimeout(() => { window.location.href = '/dashboard.html'; }, 700);
    } catch (error) {
      setLoading(loginBtn, false);
      if (error instanceof MissingIdentityError) {
        showMessage('message', 'Authentication service unavailable. Run via netlify dev.', 'error');
      } else if (error instanceof AuthError) {
        const msg = error.status === 401
          ? 'Invalid email or password.'
          : error.status === 422
          ? 'Please enter a valid email address.'
          : error.status === 403
          ? 'Signups are currently disabled. Contact support.'
          : error.message || 'Login failed. Please try again.';
        showMessage('message', msg, 'error');
      } else {
        showMessage('message', 'An unexpected error occurred.', 'error');
      }
    }
  });

  // Forgot password
  const forgotBtn = document.getElementById('forgot-btn') as HTMLButtonElement;
  forgotBtn?.addEventListener('click', async () => {
    const email = (document.getElementById('email') as HTMLInputElement).value.trim();
    if (!email) {
      showMessage('message', 'Enter your email address above first.', 'info');
      document.getElementById('email')?.focus();
      return;
    }
    forgotBtn.disabled = true;
    forgotBtn.textContent = 'Sending...';
    try {
      await requestPasswordRecovery(email);
      showMessage('message', 'Password reset email sent. Check your inbox.', 'success');
    } catch (error) {
      if (error instanceof AuthError) {
        showMessage('message', error.message || 'Failed to send reset email.', 'error');
      }
    } finally {
      forgotBtn.disabled = false;
      forgotBtn.textContent = 'Forgot password?';
    }
  });

  // Reset password form
  const resetForm = document.getElementById('reset-form') as HTMLFormElement;
  const resetBtn = document.getElementById('reset-btn') as HTMLButtonElement;

  resetForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const newPw = (document.getElementById('new-password') as HTMLInputElement).value;
    const confirmPw = (document.getElementById('confirm-password') as HTMLInputElement).value;

    if (newPw.length < 8) {
      showMessage('reset-message', 'Password must be at least 8 characters.', 'error');
      return;
    }
    if (newPw !== confirmPw) {
      showMessage('reset-message', 'Passwords do not match.', 'error');
      return;
    }

    resetBtn.disabled = true;
    resetBtn.innerHTML = `<span class="spinner"></span> Updating...`;
    try {
      await updateUser({ password: newPw });
      showMessage('reset-message', 'Password updated! Redirecting...', 'success');
      setTimeout(() => { window.location.href = '/dashboard.html'; }, 1200);
    } catch (error) {
      resetBtn.disabled = false;
      resetBtn.textContent = 'Update Password';
      if (error instanceof AuthError) {
        showMessage('reset-message', error.message || 'Failed to update password.', 'error');
      }
    }
  });
});
