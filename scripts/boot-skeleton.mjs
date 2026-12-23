// Writes the loading skeleton (LoadingState.jsx) into index.html, so it paints before the JS bundle
// runs and never drifts from the component. Run after changing LoadingState: npm run skeleton
import fs from 'node:fs';
import { createElement } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { createServer } from 'vite';

const START = '<!-- boot-skeleton:start (npm run skeleton) -->';
const END = '<!-- boot-skeleton:end -->';
const server = await createServer({ server: { middlewareMode: true }, appType: 'custom', logLevel: 'error' });
try {
  const { default: LoadingState } = await server.ssrLoadModule('/src/app/components/LoadingState.jsx');
  const file = new URL('../index.html', import.meta.url);
  const html = fs.readFileSync(file, 'utf8');
  const [a, b] = [html.indexOf(START), html.indexOf(END)];
  if (a < 0 || b < a) throw new Error('skeleton markers not found in index.html');
  const markup = renderToStaticMarkup(createElement(LoadingState));
  fs.writeFileSync(file, `${html.slice(0, a + START.length)}<div class="boot-skeleton">${markup}</div>${html.slice(b)}`);
  console.log(`index.html: skeleton written (${markup.length} bytes)`);
} finally {
  await server.close();
}
