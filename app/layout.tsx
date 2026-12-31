import './globals.css';
import type { Metadata, Viewport } from 'next';

export const metadata: Metadata = {
  title: '大发财 · 宿主系统',
  description: '大发财宿主系统 · 系统派发任务 · 完成得赏金 · 违纪受罚',
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: '大发财'
  },
  icons: {
    icon: [
      { url: '/icon-192.png', sizes: '192x192' },
      { url: '/icon-512.png', sizes: '512x512' }
    ],
    apple: '/apple-touch-icon.png',
    shortcut: '/favicon.ico'
  }
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  themeColor: '#0a0b0e'
};

const PRE_PAINT_THEME_SCRIPT = `(function(){try{var raw=localStorage.getItem('host_system_state_v2');var mode='dark';var accent='qianzhuang';if(raw){var s=JSON.parse(raw);if(s&&(s.themeMode==='light'||s.themeMode==='dark'||s.themeMode==='system')){mode=s.themeMode;}if(s&&typeof s.style==='string'&&s.style){accent=s.style;}}if(mode==='system'){mode=window.matchMedia&&window.matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light';}var rarity=/_mythic$/.test(accent)?'mythic':/_legendary$/.test(accent)?'legendary':/^(celestial|amethyst|lab_)/.test(accent)?'epic':'common';var visual=accent.replace(/_(legendary|mythic)$/,'');var lightMap={qianzhuang:'#f4f1ea',celestial:'#edf2f6',amethyst:'#f1eff4',lab_halo:'#ece0f4',lab_canola:'#f4e2ec',lab_cow:'#e6dff5',lab_cloud:'#d9e8f8'};var darkMap={qianzhuang:'#0a0b0e',celestial:'#0d1218',amethyst:'#131118',lab_halo:'#09090d',lab_canola:'#09090d',lab_cow:'#09090d',lab_cloud:'#09090d'};var bg=mode==='light'?(lightMap[visual]||'#f6f6f7'):(darkMap[visual]||'#0b0c0f');var r=document.documentElement;r.setAttribute('data-mode',mode);r.setAttribute('data-accent',visual);r.setAttribute('data-rarity',rarity);r.style.backgroundColor=bg;var m=document.querySelector('meta[name="theme-color"]');if(m)m.setAttribute('content',bg);}catch(e){}})();`;

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="zh-CN" data-mode="dark" data-accent="qianzhuang" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: PRE_PAINT_THEME_SCRIPT }} />
      </head>
      <body
        data-mode="dark"
        data-accent="qianzhuang"
        className="font-sans antialiased"
        suppressHydrationWarning
      >
        {children}
      </body>
    </html>
  );
}
