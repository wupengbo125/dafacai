/** @type {import('tailwindcss').Config} */
module.exports = {
  content: ['./app/**/*.{ts,tsx}', './components/**/*.{ts,tsx}', './lib/**/*.{ts,tsx}'],
  theme: {
    extend: {
      opacity: {
        12: '0.12'
      },
      colors: {
        primary: 'color-mix(in srgb, var(--primary) calc(<alpha-value> * 100%), transparent)',
        'primary-bright': 'color-mix(in srgb, var(--primary-bright) calc(<alpha-value> * 100%), transparent)',
        secondary: 'color-mix(in srgb, var(--secondary) calc(<alpha-value> * 100%), transparent)',
        'bg-base': 'color-mix(in srgb, var(--bg-base) calc(<alpha-value> * 100%), transparent)',
        'panel-bg': 'color-mix(in srgb, var(--panel-bg) calc(<alpha-value> * 100%), transparent)',
        'panel-sub': 'color-mix(in srgb, var(--panel-sub-bg) calc(<alpha-value> * 100%), transparent)',
        'text-main': 'color-mix(in srgb, var(--text-main) calc(<alpha-value> * 100%), transparent)',
        'text-sub': 'color-mix(in srgb, var(--text-sub) calc(<alpha-value> * 100%), transparent)',
        'text-muted': 'color-mix(in srgb, var(--text-muted) calc(<alpha-value> * 100%), transparent)',
        'btn-ink': 'color-mix(in srgb, var(--btn-ink) calc(<alpha-value> * 100%), transparent)',
        line: 'color-mix(in srgb, var(--border-subtle) calc(<alpha-value> * 100%), transparent)',
        'line-strong': 'color-mix(in srgb, var(--border-strong) calc(<alpha-value> * 100%), transparent)',
        positive: 'color-mix(in srgb, var(--positive) calc(<alpha-value> * 100%), transparent)',
        'positive-soft': 'color-mix(in srgb, var(--positive-bg) calc(<alpha-value> * 100%), transparent)',
        negative: 'color-mix(in srgb, var(--negative) calc(<alpha-value> * 100%), transparent)',
        'negative-soft': 'color-mix(in srgb, var(--negative-bg) calc(<alpha-value> * 100%), transparent)',
        'negative-line': 'color-mix(in srgb, var(--negative-border) calc(<alpha-value> * 100%), transparent)',
        overlay: 'color-mix(in srgb, var(--overlay-bg) calc(<alpha-value> * 100%), transparent)',
        'accent-wealth': 'color-mix(in srgb, var(--accent-wealth) calc(<alpha-value> * 100%), transparent)',
        'accent-health': 'color-mix(in srgb, var(--accent-health) calc(<alpha-value> * 100%), transparent)',
        'accent-life': 'color-mix(in srgb, var(--accent-life) calc(<alpha-value> * 100%), transparent)'
      },
      fontFamily: {
        sans: ['"PingFang SC"', '"Hiragino Sans GB"', '"Microsoft YaHei"', '"Noto Sans SC"', 'system-ui', 'sans-serif'],
        hud: ['ui-monospace', 'SFMono-Regular', 'Menlo', 'Monaco', 'Consolas', 'monospace']
      }
    }
  },
  plugins: []
};
