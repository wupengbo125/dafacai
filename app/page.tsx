import fs from 'node:fs';
import path from 'node:path';

const read = (name: string) =>
  fs.readFileSync(path.join(process.cwd(), 'content', name), 'utf8');

export const dynamic = 'force-static';

export default function Page() {
  const css = read('host-system.css');
  const body = read('host-system.body.html');
  const engine = read('host-system.js');

  return (
    <>
      <link rel="preconnect" href="https://fonts.googleapis.com" />
      <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
      <link
        href="https://fonts.googleapis.com/css2?family=Noto+Sans+SC:wght@400;500;700;900&family=Orbitron:wght@500;700;900&display=swap"
        rel="stylesheet"
      />
      <style dangerouslySetInnerHTML={{ __html: css }} />
      <div dangerouslySetInnerHTML={{ __html: body }} />
      <script dangerouslySetInnerHTML={{ __html: engine }} />
    </>
  );
}
