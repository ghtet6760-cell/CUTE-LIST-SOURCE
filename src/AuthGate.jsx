import React, { useState } from 'react';
import {
  createUserWithEmailAndPassword,
  signInWithEmailAndPassword,
  sendPasswordResetEmail,
  updateProfile
} from 'firebase/auth';
import { auth } from './firebase';

export default function AuthGate() {
  const [mode, setMode] = useState('login');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  async function submit(e) {
    e.preventDefault();
    setError('');
    setBusy(true);

    try {
      if (mode === 'register') {
        if (name.trim().length < 2) throw new Error('Please enter your name.');
        const credential = await createUserWithEmailAndPassword(auth, email.trim(), password);
        await updateProfile(credential.user, { displayName: name.trim() });
      } else {
        await signInWithEmailAndPassword(auth, email.trim(), password);
      }
    } catch (err) {
      const messages = {
        'auth/email-already-in-use': 'This email is already registered.',
        'auth/invalid-email': 'Please enter a valid email.',
        'auth/weak-password': 'Password must be at least 6 characters.',
        'auth/invalid-credential': 'Incorrect email or password.',
        'auth/network-request-failed': 'Check your internet connection.',
        'auth/too-many-requests': 'Too many attempts. Please try later.'
      };
      setError(messages[err.code] || err.message || 'Something went wrong.');
    } finally {
      setBusy(false);
    }
  }

  async function resetPassword() {
    if (!email.trim()) {
      setError('Enter your email address first.');
      return;
    }
    try {
      await sendPasswordResetEmail(auth, email.trim());
      setError('Password reset email sent. Check your inbox.');
    } catch (err) {
      setError(err.message);
    }
  }

  return (
    <div className="auth-screen">
      <div className="auth-card">
        <div className="auth-logo">◆</div>
        <div className="auth-tag">✦ YOUR PRIVATE DIGITAL SPACE</div>
        <h1>CUTE <span>LISTS</span></h1>
        <p className="auth-subtitle">
          {mode === 'login' ? 'Welcome back. Sign in to continue.' : 'Create your personal account.'}
        </p>

        <div className="auth-tabs">
          <button className={mode === 'login' ? 'active' : ''} onClick={() => { setMode('login'); setError(''); }}>Login</button>
          <button className={mode === 'register' ? 'active' : ''} onClick={() => { setMode('register'); setError(''); }}>Register</button>
        </div>

        <form onSubmit={submit}>
          {mode === 'register' && (
            <label className="auth-field">
              <span>DISPLAY NAME</span>
              <input value={name} onChange={e => setName(e.target.value)} placeholder="Your name" required />
            </label>
          )}
          <label className="auth-field">
            <span>EMAIL ADDRESS</span>
            <input type="email" value={email} onChange={e => setEmail(e.target.value)} placeholder="you@example.com" required autoComplete="email" />
          </label>
          <label className="auth-field">
            <span>PASSWORD</span>
            <input type="password" value={password} onChange={e => setPassword(e.target.value)} placeholder="At least 6 characters" required minLength={6} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} />
          </label>

          {error && <div className="auth-error">{error}</div>}

          <button className="auth-submit" type="submit" disabled={busy}>
            {busy ? 'PLEASE WAIT...' : mode === 'login' ? 'SIGN IN →' : 'CREATE ACCOUNT →'}
          </button>
        </form>

        {mode === 'login' && (
          <button className="auth-forgot" onClick={resetPassword}>Forgot password?</button>
        )}

        <div className="auth-footer">
          <span>🔒</span> SECURE FIREBASE AUTHENTICATION
        </div>
      </div>
    </div>
  );
}
