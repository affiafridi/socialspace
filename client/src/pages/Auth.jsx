import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../lib/auth.jsx';
import { Logo } from '../components/Icons.jsx';

function AuthLayout({ title, children, footer }) {
  return (
    <div className="auth">
      <div className="auth__panel">
        <p className="wordmark wordmark--large">
          <Logo size={30} />
          <span>SocialSpace</span>
        </p>
        <h1 className="auth__title">{title}</h1>
        {children}
        <p className="auth__footer">{footer}</p>
      </div>
    </div>
  );
}

export function Login() {
  const { signIn } = useAuth();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await signIn(identifier, password);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Sign in"
      footer={
        <>
          New here? <Link to="/register">Create an account</Link>
        </>
      }
    >
      <form className="form" onSubmit={submit}>
        <label className="field">
          <span className="field__label">Username or email</span>
          <input
            className="input"
            value={identifier}
            onChange={(event) => setIdentifier(event.target.value)}
            autoComplete="username"
            autoCapitalize="none"
            required
            autoFocus
          />
        </label>
        <label className="field">
          <span className="field__label">Password</span>
          <input
            className="input"
            type="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            autoComplete="current-password"
            required
          />
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="button button--wide" disabled={busy}>
          {busy ? 'Signing in' : 'Sign in'}
        </button>
      </form>

      <div className="demo-note">
        <p>
          Demo accounts are set up with the seed data: <b>taha</b>, <b>ahmed</b>, <b>umar</b>, <b>mohanned</b>, <b>mohammad</b> and{' '}
          <b>zayyan</b>, all with the password <b>demo1234</b>.
        </p>
        <button
          type="button"
          className="text-button"
          onClick={() => {
            setIdentifier('taha');
            setPassword('demo1234');
            setError('');
          }}
        >
          Fill in the taha account
        </button>
      </div>
    </AuthLayout>
  );
}

export function Register() {
  const { register } = useAuth();
  const [form, setForm] = useState({ displayName: '', username: '', email: '', password: '' });
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const update = (field) => (event) => setForm((current) => ({ ...current, [field]: event.target.value }));

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await register(form);
    } catch (err) {
      setError(err.message);
      setBusy(false);
    }
  }

  return (
    <AuthLayout
      title="Create an account"
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
        </>
      }
    >
      <form className="form" onSubmit={submit}>
        <label className="field">
          <span className="field__label">Name</span>
          <input className="input" value={form.displayName} onChange={update('displayName')} autoComplete="name" maxLength={50} required autoFocus />
        </label>
        <label className="field">
          <span className="field__label">Username</span>
          <input
            className="input"
            value={form.username}
            onChange={(event) => setForm((current) => ({ ...current, username: event.target.value.toLowerCase() }))}
            autoComplete="username"
            autoCapitalize="none"
            pattern="[a-z0-9_]{3,20}"
            maxLength={20}
            required
          />
          <span className="field__hint">3–20 lowercase letters, numbers or underscores</span>
        </label>
        <label className="field">
          <span className="field__label">Email</span>
          <input className="input" type="email" value={form.email} onChange={update('email')} autoComplete="email" required />
        </label>
        <label className="field">
          <span className="field__label">Password</span>
          <input
            className="input"
            type="password"
            value={form.password}
            onChange={update('password')}
            autoComplete="new-password"
            minLength={8}
            maxLength={72}
            required
          />
          <span className="field__hint">At least 8 characters</span>
        </label>
        {error && (
          <p className="form-error" role="alert">
            {error}
          </p>
        )}
        <button type="submit" className="button button--wide" disabled={busy}>
          {busy ? 'Creating account' : 'Create account'}
        </button>
      </form>
    </AuthLayout>
  );
}
