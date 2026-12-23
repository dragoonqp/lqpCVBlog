import { readdirSync, readFileSync } from 'node:fs';

// Ship PDF.js character maps and fallback fonts on the same origin. The reader
// requests only the files used by the current PDF, including CJK CID fonts.
function pdfAssets(compiler) {
  const name = 'ResumePdfAssets';
  compiler.hooks.thisCompilation.tap(name, (compilation) => {
    compilation.hooks.processAssets.tap(name, () => {
      for (const folder of ['cmaps', 'standard_fonts']) {
        const directory = new URL(
          `./node_modules/pdfjs-dist/${folder}/`,
          import.meta.url,
        );
        for (const file of readdirSync(directory)) {
          compilation.emitAsset(
            `static/pdfjs/${folder}/${file}`,
            new compiler.webpack.sources.RawSource(
              readFileSync(new URL(file, directory)),
            ),
          );
        }
      }
    });
  });
}

/** @type {import('next').NextConfig} */
const nextConfig = {
  webpack(config, { isServer }) {
    if (isServer)
      config.externals.push({ 'node:sqlite': 'commonjs node:sqlite' });
    else config.plugins.push({ apply: pdfAssets });
    return config;
  },
};
export default nextConfig;
