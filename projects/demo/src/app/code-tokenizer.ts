export type CodeTokenType =
  | 'plain'
  | 'comment'
  | 'keyword'
  | 'string'
  | 'number'
  | 'tag'
  | 'attr'
  | 'prop';

export interface CodeToken {
  type: CodeTokenType;
  text: string;
}

const TOKEN_PATTERN =
  /(\/\/[^\n]*|<!--[\s\S]*?-->)|('(?:\\.|[^'\\])*'|"(?:\\.|[^"\\])*")|(<\/?ngx-[\w-]+|<\/?[a-z][\w-]*|\/>)|(\[[\w-]+\]|\([\w-]+\))|\b(import|from|export|class|readonly|const|true|false|undefined|inject)\b|(\b[a-zA-Z_]\w*(?=\s*:))|(\b\d+\b)/g;

/** Tokenizes TypeScript and Angular HTML snippets without DOM innerHTML. */
export function tokenizeCode(code: string): CodeToken[] {
  const tokens: CodeToken[] = [];
  let lastIndex = 0;

  for (const match of code.matchAll(TOKEN_PATTERN)) {
    const index = match.index ?? 0;
    if (index > lastIndex) {
      tokens.push({ type: 'plain', text: code.slice(lastIndex, index) });
    }

    const text = match[0];
    let type: CodeTokenType = 'plain';
    if (match[1]) {
      type = 'comment';
    } else if (match[2]) {
      type = 'string';
    } else if (match[3]) {
      type = 'tag';
    } else if (match[4]) {
      type = 'attr';
    } else if (match[5]) {
      type = 'keyword';
    } else if (match[6]) {
      type = 'prop';
    } else if (match[7]) {
      type = 'number';
    }

    tokens.push({ type, text });
    lastIndex = index + text.length;
  }

  if (lastIndex < code.length) {
    tokens.push({ type: 'plain', text: code.slice(lastIndex) });
  }

  return tokens;
}
