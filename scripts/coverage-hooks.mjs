import { registerHooks } from 'node:module';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const scriptsDir = path.dirname(fileURLToPath(import.meta.url));
const standInUrl = pathToFileURL(path.join(scriptsDir, 'testing-stand-in.mjs')).href;

registerHooks({
  resolve(specifier, context, nextResolve) {
    if (specifier === 'claude-code/testing') {
      return { url: standInUrl, shortCircuit: true };
    }
    if (
      (specifier.startsWith('./') || specifier.startsWith('../')) &&
      !/\.[a-z]+$/i.test(specifier)
    ) {
      return nextResolve(`${specifier}.ts`, context);
    }
    return nextResolve(specifier, context);
  },
});
