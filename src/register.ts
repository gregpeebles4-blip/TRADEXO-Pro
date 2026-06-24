import {
  signup,
  getUser,
  handleAuthCallback,
  AuthError,
  MissingIdentityError,
} from '@netlify/identity';

function showMessage(msg: string, type: 'success' | 'error' | 'info') {
  const el = document.getElementById('message');
  if (!el) return;
  el.textContent = msg;
  el.className = `message ${type}`;
  el.style.display = 'block';
}

async function init() {
  // Handle any auth callbacks
  try {
    const result = await handleAuthCallback();
    if (result?.type === 'confirmation') {
      window.location.href = '/dashboard.html';
      return;
    }
  } catch {
    // normal load
  }

  // Redirect if already logged in
  try {
    const user = await getUser();
    if (user) {
      window.location.href = '/dashboard.html';
      return;
    }
  } catch {
    // continue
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

  // Registration form
  const registerForm = document.getElementById('register-form') as HTMLFormElement;
  const registerBtn = document.getElementById('register-btn') as HTMLButtonElement;

  registerForm?.addEventListener('submit', async (e) => {
    e.preventDefault();

    const firstName = (document.getElementById('first-name') as HTMLInputElement).value.trim();
    const lastName  = (document.getElementById('last-name') as HTMLInputElement).value.trim();
    const email     = (document.getElementById('email') as HTMLInputElement).value.trim();
    const password  = (document.getElementById('password') as HTMLInputElement).value;
    const confirmPw = (document.getElementById('confirm-password') as HTMLInputElement).value;

    if (!firstName || !lastName) {
      showMessage('Please enter your first and last name.', 'error');
      return;
    }
    if (!email) {
      showMessage('Please enter your email address.', 'error');
      return;
    }
    if (password.length < 8) {
      showMessage('Password must be at least 8 characters.', 'error');
      return;
    }
    if (password !== confirmPw) {
      showMessage('Passwords do not match.', 'error');
      return;
    }

    registerBtn.disabled = true;
    registerBtn.innerHTML = `<span class="spinner"></span> Creating account...`;

    try {
      const user = await signup(email, password, {
        full_name: `${firstName} ${lastName}`,
      });

      if (user.emailVerified) {
        // Auto-confirm is enabled — user is logged in
        showMessage('Account created! Redirecting...', 'success');
        setTimeout(() => { window.location.href = '/dashboard.html'; }, 800);
      } else {
        // Show email confirmation UI
        const registerSection = document.getElementById('register-section');
        const confirmSection  = document.getElementById('confirm-section');
        const emailDisplay    = document.getElementById('confirm-email-display');

        if (registerSection) registerSection.style.display = 'none';
        if (confirmSection)  confirmSection.style.display  = 'block';
        if (emailDisplay)    emailDisplay.textContent       = email;
      }
    } catch (error) {
      registerBtn.disabled = false;
      registerBtn.textContent = 'Create Account';

      if (error instanceof MissingIdentityError) {
        showMessage('Authentication service unavailable. Run via netlify dev.', 'error');
      } else if (error instanceof AuthError) {
        const msg = error.status === 403
          ? 'New registrations are currently closed.'
          : error.status === 422
          ? 'Invalid email or password format.'
          : error.message || 'Registration failed. Please try again.';
        showMessage(msg, 'error');
      } else {
        showMessage('An unexpected error occurred.', 'error');
      }
    }
  });
});
