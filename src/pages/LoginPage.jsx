import React, { useState } from 'react';
import { supabase } from '../lib/supabase';

export default function LoginPage() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [mode, setMode] = useState('login'); // login | forgot
  const [forgotSent, setForgotSent] = useState(false);

  const handleLogin = async (e) => {
    e.preventDefault();
    setError('');
    if (!email || !password) { setError('Please enter your email and password.'); return; }
    setLoading(true);
    const { error: err } = await supabase.auth.signInWithPassword({ email, password });
    if (err) setError(err.message === 'Invalid login credentials' ? 'Wrong email or password. Please try again.' : err.message);
    setLoading(false);
  };

  const handleForgot = async (e) => {
    e.preventDefault();
    setError('');
    if (!email) { setError('Please enter your email address.'); return; }
    setLoading(true);
    const { error: err } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin,
    });
    if (err) setError(err.message);
    else setForgotSent(true);
    setLoading(false);
  };

  return (
    <div style={{
      minHeight: '100vh',
      background: 'var(--bg)',
      display: 'flex',
      alignItems: 'center',
      justifyContent: 'center',
      padding: 20,
    }}>
      {/* Background decoration */}
      <div style={{
        position: 'fixed', inset: 0, overflow: 'hidden', pointerEvents: 'none',
      }}>
        <div style={{
          position: 'absolute', top: '-20%', right: '-10%',
          width: 600, height: 600,
          background: 'radial-gradient(circle, rgba(245,158,11,0.06) 0%, transparent 70%)',
          borderRadius: '50%',
        }} />
        <div style={{
          position: 'absolute', bottom: '-20%', left: '-10%',
          width: 500, height: 500,
          background: 'radial-gradient(circle, rgba(59,130,246,0.05) 0%, transparent 70%)',
          borderRadius: '50%',
        }} />
      </div>

      <div style={{ width: '100%', maxWidth: 420, position: 'relative' }}>
        {/* Logo */}
        <div style={{ textAlign: 'center', marginBottom: 32 }}>
          <div style={{
            display: 'inline-flex', alignItems: 'center', justifyContent: 'center',
            width: 56, height: 56, borderRadius: 16,
            background: 'rgba(245,158,11,0.12)',
            border: '1px solid rgba(245,158,11,0.2)',
            marginBottom: 16,
            fontSize: 28,
          }}>🏫</div>
          <h1 style={{
            fontFamily: 'Syne, sans-serif', fontSize: 28, fontWeight: 800,
            color: 'var(--accent)', letterSpacing: '-0.5px',
          }}>MurriPay</h1>
          <p style={{ color: 'var(--text3)', fontSize: 13, marginTop: 4 }}>School CRM · Staff Portal</p>
        </div>

        {/* Card */}
        <div style={{
          background: 'var(--surface)',
          border: '1px solid var(--border)',
          borderRadius: 16,
          padding: 32,
        }}>
          {mode === 'login' ? (
            <>
              <h2 style={{ fontSize: 18, marginBottom: 6 }}>Welcome back</h2>
              <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 24 }}>Sign in to your MurriPay CRM account</p>

              <form onSubmit={handleLogin}>
                <div className="form-group">
                  <label className="form-label">Email address</label>
                  <input
                    className="input"
                    type="email"
                    placeholder="you@example.com"
                    value={email}
                    onChange={e => setEmail(e.target.value)}
                    autoFocus
                    autoComplete="email"
                  />
                </div>
                <div className="form-group">
                  <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 5 }}>
                    <label className="form-label" style={{ margin: 0 }}>Password</label>
                    <button type="button" onClick={() => { setMode('forgot'); setError(''); }}
                      style={{ fontSize: 12, color: 'var(--accent3)', background: 'none', border: 'none', cursor: 'pointer' }}>
                      Forgot password?
                    </button>
                  </div>
                  <input
                    className="input"
                    type="password"
                    placeholder="••••••••"
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    autoComplete="current-password"
                  />
                </div>

                {error && (
                  <div style={{
                    background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)',
                    borderRadius: 8, padding: '10px 14px', marginBottom: 16,
                    fontSize: 13, color: '#f87171',
                  }}>
                    ⚠ {error}
                  </div>
                )}

                <button
                  type="submit"
                  className="btn btn-primary"
                  style={{ width: '100%', justifyContent: 'center', padding: '11px', fontSize: 14, marginTop: 4 }}
                  disabled={loading}
                >
                  {loading ? 'Signing in…' : 'Sign In →'}
                </button>
              </form>
            </>
          ) : (
            <>
              <button onClick={() => { setMode('login'); setError(''); setForgotSent(false); }}
                style={{ fontSize: 12, color: 'var(--text3)', background: 'none', border: 'none', cursor: 'pointer', marginBottom: 16, display: 'flex', alignItems: 'center', gap: 4 }}>
                ← Back to login
              </button>
              <h2 style={{ fontSize: 18, marginBottom: 6 }}>Reset password</h2>
              <p style={{ fontSize: 13, color: 'var(--text3)', marginBottom: 24 }}>Enter your email and we'll send you a reset link</p>

              {forgotSent ? (
                <div style={{
                  background: 'rgba(16,185,129,0.1)', border: '1px solid rgba(16,185,129,0.25)',
                  borderRadius: 8, padding: '14px', fontSize: 13, color: '#34d399', textAlign: 'center',
                }}>
                  ✓ Reset link sent! Check your email inbox.
                </div>
              ) : (
                <form onSubmit={handleForgot}>
                  <div className="form-group">
                    <label className="form-label">Email address</label>
                    <input className="input" type="email" placeholder="you@example.com" value={email} onChange={e => setEmail(e.target.value)} autoFocus />
                  </div>
                  {error && (
                    <div style={{ background: 'rgba(239,68,68,0.1)', border: '1px solid rgba(239,68,68,0.25)', borderRadius: 8, padding: '10px 14px', marginBottom: 16, fontSize: 13, color: '#f87171' }}>
                      ⚠ {error}
                    </div>
                  )}
                  <button type="submit" className="btn btn-primary" style={{ width: '100%', justifyContent: 'center', padding: 11, fontSize: 14 }} disabled={loading}>
                    {loading ? 'Sending…' : 'Send Reset Link'}
                  </button>
                </form>
              )}
            </>
          )}
        </div>

        <p style={{ textAlign: 'center', fontSize: 12, color: 'var(--text3)', marginTop: 20 }}>
          Only MurriPay staff can access this system.<br />Contact your admin to get an account.
        </p>
      </div>
    </div>
  );
}
