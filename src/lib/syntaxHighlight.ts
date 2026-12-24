export type TokenKind = 'plain' | 'kw' | 'str' | 'num' | 'comment' | 'fn';

export interface SyntaxToken {
  kind: TokenKind;
  text: string;
}

const KEYWORDS = new Set([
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
]);

export function tokenizeTsLine(code: string): SyntaxToken[] {
  const tokens: SyntaxToken[] = [];
  let i = 0;

  while (i < code.length) {
    const ch = code[i];

    // Line comment
    if (ch === '/' && code[i + 1] === '/') {
      tokens.push({ kind: 'comment', text: code.slice(i) });
      break;
    }

    // String literal
    if (ch === "'" || ch === '"' || ch === '`') {
      let end = i + 1;
      while (end < code.length && code[end] !== ch) {
        if (code[end] === '\\') end++;
        end++;
      }
      tokens.push({ kind: 'str', text: code.slice(i, Math.min(code.length, end + 1)) });
      i = end + 1;
      continue;
    }

    // Numeric literal
    if (/[0-9]/.test(ch) && (i === 0 || !/[A-Za-z0-9_$]/.test(code[i - 1]))) {
      let end = i + 1;
      while (end < code.length && /[0-9_.]/.test(code[end])) end++;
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
      const kind: TokenKind = KEYWORDS.has(word) ? 'kw' : isCall ? 'fn' : 'plain';
      tokens.push({ kind, text: word });
      i = end;
      continue;
    }

    // Group punctuation/whitespace cleanly
    let end = i + 1;
    while (end < code.length && !/[A-Za-z0-9_$'"`/]/.test(code[end])) end++;
    tokens.push({ kind: 'plain', text: code.slice(i, end) });
    i = end;
  }

  return tokens;
}
