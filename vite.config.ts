import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  plugins: [
    {
      name: 'preload-critical-woff2',
      transformIndexHtml: {
        order: 'post',
        handler(html, ctx) {
          if (!ctx.bundle) return html;
          const critical = Object.keys(ctx.bundle).filter(
            (name) =>
              name.endsWith('.woff2') &&
              (name.includes('bricolage-grotesque-latin-wght') ||
                name.includes('schibsted-grotesk-latin-400'))
          );
          if (critical.length !== 2) {
            throw new Error(
              `Expected 2 critical font preloads (bricolage-grotesque-latin-wght, schibsted-grotesk-latin-400), found ${critical.length}: ${critical.join(', ')}`
            );
          }
          const links = critical
            .map((href) => `<link rel="preload" href="./${href}" as="font" type="font/woff2" crossorigin>`)
            .join('\n    ');
          return html.replace('</head>', `    ${links}\n  </head>`);
        },
      },
    },
  ],
  build: {
    target: 'es2022',
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
          motion: ['gsap', 'lenis'],
        },
      },
    },
  },
  test: {
    environment: 'jsdom',
    globals: true,
  },
});
