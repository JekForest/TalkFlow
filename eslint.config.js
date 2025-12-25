import js from '@eslint/js'
import tseslint from 'typescript-eslint'
import globals from 'globals'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)

export default [
  {
    ignores: ['**/node_modules/**', '**/dist/**', '**/*.d.ts']
  },

  js.configs.recommended,

  // shared package - platform agnostic, no specific environment globals
  {
    files: ['packages/shared/**/*.ts'],
    languageOptions: {
      parser: tseslint.parser,
      parserOptions: {
        tsconfigRootDir: path.join(__dirname, 'packages/shared'),
        project: './tsconfig.json'
      }
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin
    },
    rules: {
      ...tseslint.configs.recommended[0].rules
    }
  },

  // web package - browser environment
  {
    files: ['packages/web/**/*.{ts,tsx}'],
    languageOptions: {
      globals: {
        ...globals.browser
      },
      parser: tseslint.parser,
      parserOptions: {
        tsconfigRootDir: path.join(__dirname, 'packages/web'),
        project: ['./tsconfig.app.json', './tsconfig.node.json']
      }
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin
    },
    rules: {
      ...tseslint.configs.recommended[0].rules
    }
  },

  // server package - Node.js environment
  {
    files: ['packages/server/**/*.ts'],
    languageOptions: {
      globals: globals.node,
      ecmaVersion: 'latest',     // 语法能力
      sourceType: 'module',      // 模块系统
      parser: tseslint.parser,
      parserOptions: {
        tsconfigRootDir: path.join(__dirname, 'packages/server'),
        project: './tsconfig.json'
      }
    },
    plugins: {
      '@typescript-eslint': tseslint.plugin
    },
    rules: {
      ...tseslint.configs.recommended[0].rules,
      'no-undef': 'off',
      'no-empty': 'off',
      'no-unused-vars': ['warn', { argsIgnorePattern: '^_' }]
    },
  }
]
