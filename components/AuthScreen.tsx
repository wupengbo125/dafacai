'use client';

// @ts-nocheck -- copied from dafacai feat/qianzhuang-skin; typechecked under the branch tsconfig.

import { useState, type FormEvent } from 'react';
import { isValidToken } from '@/lib/cloud-sync';

interface AuthScreenProps {
  onLogin: (username: string, password: string) => Promise<string | null>;
  onRegister: (username: string, password: string) => Promise<string | null>;
  onLoginLegacy: (token: string) => Promise<string | null>;
}

const USERNAME_RE = /^[\u4e00-\u9fffA-Za-z0-9_]{2,20}$/;

export function AuthScreen({ onLogin, onRegister, onLoginLegacy }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register' | 'legacy'>('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [legacyToken, setLegacyToken] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const switchMode = (next: 'login' | 'register' | 'legacy') => {
    setMode(next);
    setPassword('');
    setConfirm('');
    setError('');
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'legacy') {
      const token = legacyToken.replace(/\s+/g, '');
      if (!isValidToken(token)) {
        setError('API Token 需为 20–60 位数字和字母');
        return;
      }
      setLoading(true);
      setError('');
      const err = await onLoginLegacy(token);
      if (err) setError(err);
      setLoading(false);
      return;
    }
    const name = username.trim();
    if (!USERNAME_RE.test(name)) {
      setError('用户名需为 2–20 位中文、字母、数字或下划线');
      return;
    }
    if (password.length < 6 || password.length > 64) {
      setError('密码需为 6–64 位，自己记得住就行');
      return;
    }
    if (mode === 'register' && password !== confirm) {
      setError('两次输入的密码不一致');
      return;
    }
    setLoading(true);
    setError('');
    const err =
      mode === 'login' ? await onLogin(name, password) : await onRegister(name, password);
    if (err) setError(err);
    setLoading(false);
  };

  const inputClass =
    'w-full min-h-[46px] bg-panel-sub border border-line-strong rounded-xl px-3 py-2.5 text-sm text-text-main placeholder:text-text-muted focus:outline-none focus:border-primary';

  return (
    <main className="app-shell justify-center">
      <div className="hud-frame-wrap hud-frame-strong w-full">
        <div className="hud-frame-body p-6 relative space-y-4">
          <div className="text-center">
            <div className="flex items-center justify-center gap-2.5 mb-3">
              <span className="host-emblem" aria-hidden="true">
                <svg viewBox="0 0 20 20" className="w-4 h-4" fill="none">
                  <path d="M10 2.5L17 10L10 17.5L3 10L10 2.5Z" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
                  <circle cx="10" cy="10" r="2.2" fill="currentColor" />
                </svg>
              </span>
              <span className="text-left">
                <span className="qz-brand block">大发财</span>
                <span className="qz-brand-sub block">宿主系统</span>
              </span>
            </div>
            <h1 className="qz-auth-title">
              {mode === 'register'
                ? '叮！宿主，开户绑定'
                : mode === 'legacy'
                  ? '叮！老宿主，这边请'
                  : '叮！宿主，欢迎回来'}
            </h1>
            <p className="text-[13px] text-text-muted mt-1.5">
              {mode === 'register'
                ? '自己定一个用户名和密码，记住它，系统认这个'
                : mode === 'legacy'
                  ? '使用旧版密钥登录，原有数据完整保留'
                  : '输入用户名和密码，系统核验后派发任务'}
            </p>
          </div>

          <div className="grid grid-cols-3 gap-1.5 bg-panel-sub p-1 rounded-xl border border-line" role="tablist" aria-label="登录方式">
            {(
              [
                ['login', '用户名登录'],
                ['register', '注册新账号'],
                ['legacy', 'API Token']
              ] as const
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                role="tab"
                aria-selected={mode === key}
                onClick={() => switchMode(key)}
                className={`min-h-[42px] py-2 rounded-lg text-xs transition-colors ${
                  mode === key
                    ? 'font-bold bg-primary text-btn-ink'
                    : 'font-medium text-text-sub hover:text-text-main'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            {mode === 'legacy' ? (
              <div>
                <label htmlFor="legacy-token" className="text-xs text-text-muted block mb-1.5">
                  API Token（旧密钥）
                </label>
                <input
                  id="legacy-token"
                  type="text"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="none"
                  spellCheck={false}
                  value={legacyToken}
                  onChange={(e) => {
                    setLegacyToken(e.target.value.slice(0, 60));
                    if (error) setError('');
                  }}
                  placeholder="输入 20–60 位旧密钥"
                  className={inputClass}
                />
              </div>
            ) : (
              <>
                <div>
                  <label htmlFor="auth-username" className="text-xs text-text-muted block mb-1.5">
                    用户名
                  </label>
                  <input
                    id="auth-username"
                    type="text"
                    autoComplete="username"
                    autoCorrect="off"
                    autoCapitalize="none"
                    spellCheck={false}
                    value={username}
                    onChange={(e) => {
                      setUsername(e.target.value.slice(0, 20));
                      if (error) setError('');
                    }}
                    placeholder={mode === 'register' ? '给自己起个名字，2–20 位' : '你的用户名'}
                    className={inputClass}
                  />
                </div>
                <div>
                  <label htmlFor="auth-password" className="text-xs text-text-muted block mb-1.5">
                    密码
                  </label>
                  <div className="relative">
                    <input
                      id="auth-password"
                      type={showPassword ? 'text' : 'password'}
                      autoComplete={mode === 'register' ? 'new-password' : 'current-password'}
                      value={password}
                      onChange={(e) => {
                        setPassword(e.target.value.slice(0, 64));
                        if (error) setError('');
                      }}
                      placeholder={mode === 'register' ? '6–64 位，自己记得住' : '你的密码'}
                      className={`${inputClass} pr-16`}
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword((v) => !v)}
                      aria-label={showPassword ? '隐藏密码' : '显示密码'}
                      className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] px-3 text-xs text-text-muted hover:text-text-main"
                    >
                      {showPassword ? '隐藏' : '显示'}
                    </button>
                  </div>
                </div>
                {mode === 'register' && (
                  <div>
                    <label htmlFor="auth-confirm" className="text-xs text-text-muted block mb-1.5">
                      确认密码
                    </label>
                    <div className="relative">
                      <input
                        id="auth-confirm"
                        type={showPassword ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirm}
                        onChange={(e) => {
                          setConfirm(e.target.value.slice(0, 64));
                          if (error) setError('');
                        }}
                        placeholder="再次输入密码"
                        className={`${inputClass} pr-16`}
                      />
                      <button
                        type="button"
                        onClick={() => setShowPassword((v) => !v)}
                        aria-label={showPassword ? '隐藏密码' : '显示密码'}
                        className="absolute right-1 top-1/2 -translate-y-1/2 min-h-[44px] px-3 text-xs text-text-muted hover:text-text-main"
                      >
                        {showPassword ? '隐藏' : '显示'}
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {error && (
              <div
                role="alert"
                className="px-3 py-2.5 rounded-xl bg-negative-soft border border-negative-line text-[13px] text-negative"
              >
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading}
              className={`btn-hud-primary w-full py-3 text-sm tracking-wide ${
                loading ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              {loading
                ? '系统核验中…'
                : mode === 'login'
                  ? '登录接入'
                  : mode === 'register'
                    ? '注册并绑定'
                    : '用 API Token 登录'}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
