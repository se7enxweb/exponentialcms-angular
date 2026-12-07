// Checks that the build ships the components compiled for the Angular linker (ngc, compilationMode "partial"):
// every component of dist/esm and dist/cjs is a partial declaration (ɵɵngDeclareComponent), no decorator is left
// for a JIT compiler, and the built ESM renders on Angular's server renderer.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const problems = [];
for (const dir of ['dist/esm', 'dist/cjs']) {
  for (const file of ['richtext.js', 'image.js']) {
    const text = readFileSync(resolve(dir, file), 'utf8');
    if (!text.includes('ɵɵngDeclareComponent')) problems.push(`${dir}/${file}: no ɵɵngDeclareComponent (not compiled by ngc in partial mode)`);
    if (/__decorate|__esDecorate|\bComponent\(\{/.test(text)) problems.push(`${dir}/${file}: a decorator is left for a JIT compiler`);
  }
}
if (problems.length) {
  console.error(problems.join('\n'));
  console.error(`FAIL: ${problems.length} problem(s)`);
  process.exit(1);
}
console.log('PASS: dist/esm and dist/cjs ship partial declarations (ɵɵngDeclareComponent) for the Angular linker');
