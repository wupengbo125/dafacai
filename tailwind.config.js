/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      colors: {
        primary: 'var(--primary)',
        'primary-bright': 'var(--primary-bright)',
        secondary: 'var(--secondary)',
        'bg-base': 'var(--bg-base)',
        'panel-bg': 'var(--panel-bg)',
        'panel-sub': 'var(--panel-sub-bg)',
        'text-main': 'var(--text-main)',
        'text-sub': 'var(--text-sub)',
        'text-muted': 'var(--text-muted)',
        'btn-ink': 'var(--btn-ink)',
        line: 'var(--border-subtle)',
        'line-strong': 'var(--border-strong)',
        positive: 'var(--positive)',
        'positive-soft': 'var(--positive-bg)',
        negative: 'var(--negative)',
        'negative-soft': 'var(--negative-bg)',
        'negative-line': 'var(--negative-border)',
        overlay: 'var(--overlay-bg)',
        'accent-wealth': 'var(--accent-wealth)',
        'accent-health': 'var(--accent-health)',
        'accent-life': 'var(--accent-life)'
      },
      fontFamily: {
        sans: ['"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
        hud: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace']
      }
    }
  },
  plugins: []
};
