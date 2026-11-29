'use client';

import { useState } from 'react';

export default function LoginPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setMsg('');
    try {
      const res = await fetch('/api/auth/' + mode, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ username, password })
      });
      const data = await res.json();
      if (!res.ok || !data.ok) {
        setMsg(data.error || '操作失败');
      } else {
        location.href = '/';
      }
    } catch (err) {
      setMsg('网络异常，请重试');
    } finally {
      setBusy(false);
    }
  }

  return (
    <div style={{ minHeight: '100vh', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20, background: '#050608', backgroundImage: 'radial-gradient(ellipse 75% 55% at 50% 30%, rgba(234,179,8,0.14), rgba(5,6,8,0.99) 74%)', color: '#f8fafc', fontFamily: '"Noto Sans SC", system-ui, sans-serif' }}>
      <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;700;900&family=Orbitron:wght@500;700;900&display=swap" rel="stylesheet" />
      <form onSubmit={submit} style={{ width: '100%', maxWidth: 380, background: 'rgba(14,16,22,0.86)', border: '1px solid rgba(234,179,8,0.55)', clipPath: 'polygon(14px 0, calc(100% - 14px) 0, 100% 14px, 100% calc(100% - 14px), calc(100% - 14px) 100%, 14px 100%, 0 calc(100% - 14px), 0 14px)', padding: 22, boxShadow: 'inset 0 0 24px rgba(234,179,8,0.10)' }}>
        <div style={{ fontSize: 10, letterSpacing: '0.2em', textAlign: 'center', color: '#eab308', border: '1px solid rgba(234,179,8,0.5)', borderRadius: 999, padding: '6px 10px', display: 'inline-block', marginBottom: 14 }}>
          HOST SYSTEM AUTH
        </div>
        <h1 style={{ margin: '0 0 4px', fontSize: 22, fontWeight: 900, textAlign: 'center' }}>宿主系统</h1>
        <p style={{ margin: '0 0 16px', fontSize: 12, textAlign: 'center', color: '#94a3b8' }}>
          {mode === 'login' ? '登录后进入你的宿主面板' : '设置账号与密码，注册后自动登录'}
        </p>

        <div style={{ display: 'flex', gap: 6, marginBottom: 14, background: 'rgba(0,0,0,0.55)', padding: 4, borderRadius: 10, border: '1px solid rgba(255,255,255,0.1)' }}>
          {(['login', 'register'] as const).map(k => (
            <button key={k} type="button" onClick={() => { setMode(k); setMsg(''); }}
              style={{ flex: 1, padding: '8px 0', fontSize: 12, fontWeight: 900, borderRadius: 8, border: 'none', cursor: 'pointer', background: mode === k ? '#eab308' : 'transparent', color: mode === k ? '#000' : '#e2e8f0' }}>
              {k === 'login' ? '登录' : '注册'}
            </button>
          ))}
        </div>

        <label style={{ display: 'block', fontSize: 11, color: '#94a3b8', marginBottom: 4 }}>账号</label>
        <input value={username} onChange={e => setUsername(e.target.value)} maxLength={20} placeholder="2-20 个字符，例如 老吴"
          style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', marginBottom: 12, background: 'rgba(0,0,0,0.7)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: 10, color: '#fff', fontSize: 14, outline: 'none' }} />

        <label style={{ display: 'block', fontSize: 11, color: '#94a3b8', marginBottom: 4 }}>密码</label>
        <input value={password} onChange={e => setPassword(e.target.value)} type="password" maxLength={64} placeholder="4-64 个字符"
          style={{ width: '100%', boxSizing: 'border-box', padding: '10px 12px', marginBottom: 14, background: 'rgba(0,0,0,0.7)', border: '1px solid rgba(255,255,255,0.15)', borderRadius: 10, color: '#fff', fontSize: 14, outline: 'none' }} />

        {msg ? <div style={{ fontSize: 12, color: '#fb7185', marginBottom: 10 }}>{msg}</div> : null}

        <button type="submit" disabled={busy}
          style={{ width: '100%', padding: '13px 0', fontSize: 14, fontWeight: 900, letterSpacing: '0.06em', color: '#040609', border: 'none', cursor: 'pointer', clipPath: 'polygon(10px 0, calc(100% - 10px) 0, 100% 10px, 100% calc(100% - 10px), calc(100% - 10px) 100%, 10px 100%, 0 calc(100% - 10px), 0 10px)', background: 'linear-gradient(135deg,#fde047,#eab308 55%,#b45309)', opacity: busy ? 0.6 : 1 }}>
          {busy ? '处理中…' : mode === 'login' ? '登录进入宿主面板' : '注册并进入'}
        </button>
      </form>
    </div>
  );
}
