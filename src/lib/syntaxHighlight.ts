import type { LanguageId } from '../types/setup';

export type TokenKind = 'plain' | 'kw' | 'str' | 'num' | 'comment' | 'fn';

export interface SyntaxToken {
  kind: TokenKind;
  text: string;
}

const TS_KEYWORDS = new Set([
  'export',
  'async',
  'function',
  'const',
  'let',
  'var',
  'return',
  'if',
  'else',
  'try',
  'catch',
  'await',
  'throw',
  'new',
  'for',
  'of',
  'in',
  'true',
  'false',
  'null',
  'undefined',
  'as',
  'typeof',
  'interface',
  'type',
  'class',
  'import',
  'from',
  'while',
  'switch',
  'case',
  'break',
  'continue',
]);

const PY_KEYWORDS = new Set([
  'def',
  'async',
  'await',
  'class',
  'return',
  'if',
  'elif',
  'else',
  'for',
  'in',
  'while',
  'try',
  'except',
  'finally',
  'raise',
  'with',
  'as',
  'import',
  'from',
  'pass',
  'break',
  'continue',
  'lambda',
  'and',
  'or',
  'not',
  'is',
  'None',
  'True',
  'False',
  'yield',
  'del',
  'assert',
]);

const GO_KEYWORDS = new Set([
  'package',
  'import',
  'func',
  'return',
  'var',
  'const',
  'type',
  'struct',
  'interface',
  'map',
  'chan',
  'if',
  'else',
  'for',
  'range',
  'switch',
  'case',
  'default',
  'select',
  'go',
  'defer',
  'break',
  'continue',
  'fallthrough',
  'true',
  'false',
  'nil',
  'iota',
  'error',
  'string',
  'int',
  'int64',
  'int32',
  'uint',
  'float64',
  'bool',
  'byte',
  'any',
  'make',
  'append',
  'len',
  'cap',
  'close',
  'delete',
  'copy',
  'new',
  'panic',
  'recover',
]);

function keywordsFor(language: LanguageId): Set<string> {
  if (language === 'python') return PY_KEYWORDS;
  if (language === 'go') return GO_KEYWORDS;
  return TS_KEYWORDS;
}

function readQuotedString(code: string, start: number, quote: string, raw: boolean): number {
  let end = start + 1;
  while (end < code.length && code[end] !== quote) {
    if (!raw && code[end] === '\\') end++;
    end++;
  }
  return Math.min(code.length, end + 1);
}

export function tokenizeCodeLine(code: string, language: LanguageId = 'ts'): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  const keywords = keywordsFor(language);
  let i = 0;

  while (i < code.length) {
    const ch = code[i];

    // Line comment
    if (language === 'python' && ch === '#') {
      tokens.push({ kind: 'comment', text: code.slice(i) });
      break;
    }
    if (language !== 'python' && ch === '/' && code[i + 1] === '/') {
      tokens.push({ kind: 'comment', text: code.slice(i) });
      break;
    }

    // Python decorator
    if (language === 'python' && ch === '@' && i + 1 < code.length && /[A-Za-z_]/.test(code[i + 1])) {
      let end = i + 2;
      while (end < code.length && /[A-Za-z0-9_.]/.test(code[end])) end++;
      tokens.push({ kind: 'fn', text: code.slice(i, end) });
      i = end;
      continue;
    }

    // Python prefixed string literal (f"...", r"...", b"...", etc.)
    if (
      language === 'python' &&
      /[fFrRbBuU]/.test(ch) &&
      (code[i + 1] === "'" || code[i + 1] === '"') &&
      (i === 0 || !/[A-Za-z0-9_$]/.test(code[i - 1]))
    ) {
      const quote = code[i + 1];
      const triple = code.slice(i + 1, i + 4) === quote.repeat(3);
      if (triple) {
        const close = code.indexOf(quote.repeat(3), i + 4);
        const end = close === -1 ? code.length : close + 3;
        tokens.push({ kind: 'str', text: code.slice(i, end) });
        i = end;
      } else {
        const end = readQuotedString(code, i + 1, quote, ch === 'r' || ch === 'R');
        tokens.push({ kind: 'str', text: code.slice(i, end) });
        i = end;
      }
      continue;
    }

    // Standard & triple/raw string literals
    if (ch === "'" || ch === '"' || (ch === '`' && language !== 'python')) {
      if (language === 'python' && code.slice(i, i + 3) === ch.repeat(3)) {
        const close = code.indexOf(ch.repeat(3), i + 3);
        const end = close === -1 ? code.length : close + 3;
        tokens.push({ kind: 'str', text: code.slice(i, end) });
        i = end;
      } else {
        const raw = language === 'go' && ch === '`';
        const end = readQuotedString(code, i, ch, raw);
        tokens.push({ kind: 'str', text: code.slice(i, end) });
        i = end;
      }
      continue;
    }

    // Numeric literal
    if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z0-9_$]/.test(code[i - 1]))) {
      let end = i + 1;
      if (ch === '0' && (code[end] === 'x' || code[end] === 'X')) {
        end++;
        while (end < code.length && /[0-9a-fA-F_]/.test(code[end])) end++;
      } else {
        while (end < code.length && /[0-9_.]/.test(code[end])) end++;
      }
      tokens.push({ kind: 'num', text: code.slice(i, end) });
      i = end;
      continue;
    }

    // Identifier / keyword / function call
    if (/[A-Za-z_$]/.test(ch)) {
      let end = i + 1;
      while (end < code.length && /[A-Za-z0-9_$]/.test(code[end])) end++;
      const word = code.slice(i, end);
      const isCall = code[end] === '(';
      const kind: TokenKind = keywords.has(word) ? 'kw' : isCall ? 'fn' : 'plain';
      tokens.push({ kind, text: word });
      i = end;
      continue;
    }

    // Group punctuation/whitespace cleanly without eating comment/string triggers
    let end = i + 1;
    while (end < code.length && !/[A-Za-z0-9_$'"`/#@]/.test(code[end])) end++;
    tokens.push({ kind: 'plain', text: code.slice(i, end) });
    i = end;
  }

  return tokens;
}

export function tokenizeTsLine(code: string): SyntaxToken[] {
  return tokenizeCodeLine(code, 'ts');
}
