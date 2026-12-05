import { PassThrough } from 'node:stream';
import { renderToPipeableStream } from 'react-dom/server';

/** Render a complete React tree, including any lazy modules suspended during SSR. */
export function renderToHTML(element, timeoutMs = 15_000) {
  return new Promise((resolve, reject) => {
    const output = new PassThrough();
    const chunks = [];
    let controller;
    let settled = false;
    const finish = (error, html) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      if (error) reject(error);
      else resolve(html);
    };
    const timeout = setTimeout(() => {
      controller?.abort();
      finish(new Error(`React SSR did not finish within ${timeoutMs}ms.`));
    }, timeoutMs);

    output.on('data', chunk => chunks.push(chunk));
    output.on('end', () => finish(null, Buffer.concat(chunks).toString('utf8')));
    output.on('error', error => finish(error));

    controller = renderToPipeableStream(element, {
      onAllReady: () => controller.pipe(output),
      onShellError: error => finish(error),
    });
  });
}
