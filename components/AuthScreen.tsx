'use client';

import { useState, type FormEvent } from 'react';
import { generateRandomToken, isValidToken } from '@/lib/cloud-sync';

interface AuthScreenProps {
  onLogin: (token: string) => Promise<string | null>;
  onRegister: (token: string) => Promise<string | null>;
}

export function AuthScreen({ onLogin, onRegister }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [tokenInput, setTokenInput] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const cleanToken = tokenInput.replace(/\s+/g, '');
  const len = cleanToken.length;
  const valid = isValidToken(cleanToken);

  const handleModeSwitch = (next: 'login' | 'register') => {
    setMode(next);
    setError('');
    setCopied(false);
  };

  const handleGenerate = () => {
    setTokenInput(generateRandomToken(28));
    setError('');
    setCopied(false);
  };

  const handleCopy = async () => {
    if (!cleanToken) return;
    try {
      await navigator.clipboard.writeText(cleanToken);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      setError('复制失败，请长按输入框全选复制');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!valid) {
      setError('密钥需为 20–60 位数字和字母（不含符号或空格）');
      return;
    }
    setLoading(true);
    setError('');
    const err = mode === 'login' ? await onLogin(cleanToken) : await onRegister(cleanToken);
    if (err) setError(err);
    setLoading(false);
  };

  return (
    <main className="app-shell justify-center">
      <div className="hud-frame-wrap hud-frame-strong w-full">
        <div className="hud-frame-body p-6 relative space-y-4">
          <div className="holo-scanner" aria-hidden="true" />

          <div className="text-center">
            <div className="inline-block font-hud text-[11px] tracking-[0.18em] px-3 py-1 rounded-full bg-primary/12 border border-primary/35 text-glow mb-3">
              HOST SYSTEM BINDING
            </div>
            <h1 className="text-[22px] font-bold text-glow">【宿主密钥绑定】</h1>
            <p className="text-[13px] text-text-muted mt-1.5">
              云端持久存档 · 绑定一次长期免登录
            </p>
          </div>

          <div className="grid grid-cols-2 gap-1.5 bg-black/35 p-1 rounded-xl border border-white/[0.08]">
            <button
              type="button"
              onClick={() => handleModeSwitch('login')}
              className={`min-h-[40px] py-2 rounded-lg text-xs transition-colors ${
                mode === 'login'
                  ? 'font-bold bg-primary text-[#0a0b0e]'
                  : 'font-medium text-text-sub hover:text-text-main'
              }`}
            >
              登录
            </button>
            <button
              type="button"
              onClick={() => handleModeSwitch('register')}
              className={`min-h-[40px] py-2 rounded-lg text-xs transition-colors ${
                mode === 'register'
                  ? 'font-bold bg-primary text-[#0a0b0e]'
                  : 'font-medium text-text-sub hover:text-text-main'
              }`}
            >
              注册
            </button>
          </div>

          <form onSubmit={handleSubmit} className="space-y-3">
            <div>
              <div className="flex items-center justify-between text-xs text-text-muted mb-1.5">
                <span>专属密钥</span>
                <span
                  className={`font-hud tabular-hud ${
                    valid ? 'text-emerald-300' : len > 0 ? 'text-glow' : 'text-text-muted'
                  }`}
                >
                  {len} / 20–60
                </span>
              </div>
              <input
                type="text"
                autoComplete="off"
                autoCorrect="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={60}
                value={tokenInput}
                onChange={(e) => {
                  setTokenInput(e.target.value);
                  if (error) setError('');
                }}
                placeholder={
                  mode === 'register'
                    ? '输入 20–60 位数字+字母，或点下方生成'
                    : '输入已绑定的 20–60 位数字+字母密钥'
                }
                className="w-full min-h-[44px] bg-black/40 border border-white/15 rounded-xl px-3 py-2.5 text-sm font-hud tracking-wide text-text-main focus:outline-none focus:border-primary"
              />
            </div>

            {mode === 'register' && (
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleGenerate}
                  className="btn-hud-ghost min-h-[40px] flex-1 py-2 text-xs font-semibold"
                >
                  随机生成 28 位
                </button>
                {len > 0 && (
                  <button
                    type="button"
                    onClick={handleCopy}
                    className="btn-hud-ghost min-h-[40px] px-3.5 py-2 text-xs font-semibold shrink-0"
                  >
                    {copied ? '已复制' : '复制'}
                  </button>
                )}
              </div>
            )}

            <p className="text-xs text-text-muted leading-relaxed">
              20–60 位字母与数字，账号密码合一，本机长期记住，请自行妥善保存密钥。
            </p>

            {error && (
              <div className="px-3 py-2.5 rounded-xl bg-rose-500/15 border border-rose-400/35 text-[13px] text-rose-200">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={loading || !valid}
              className={`btn-hud-primary w-full py-3 text-sm tracking-wide ${
                loading || !valid ? 'opacity-50 cursor-not-allowed' : ''
              }`}
            >
              {loading
                ? '连接系统...'
                : mode === 'login'
                  ? '登录接入'
                  : '注册并绑定'}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
