import { defineConfig, globalIgnores } from 'eslint/config';
import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTs from 'eslint-config-next/typescript';

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // eslint-plugin-react-hooks 7 (shipped with eslint-config-next 16) adds the
    // React Compiler rules as errors. The existing code hydrates state from
    // localStorage inside effects and mutates canvas refs, which these rules
    // flag. They are reported as warnings until the effects are refactored
    // (tracked in a follow-up issue) so that the framework upgrade stays a
    // dependency change and not a behaviour change.
    rules: {
      'react-hooks/set-state-in-effect': 'warn',
      'react-hooks/immutability': 'warn',
      'react-hooks/refs': 'warn',
    },
  },
  globalIgnores(['.next/**', 'out/**', 'build/**', 'coverage/**', 'playwright-report/**', 'test-results/**', 'next-env.d.ts']),
]);

export default eslintConfig;
