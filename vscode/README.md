# Zera Language Extension (VS Code & Antigravity)

Official editor support for the **Zera Programming Language** (`.zera`), compatible with both **Visual Studio Code** and **Antigravity IDE**.

## Features
- **Syntax Highlighting:** TextMate grammar covering keywords (`async`, `await`, `do`, `while`, `match`, `case`, `default`, `fn`, `class`, `try/catch/finally`), arrow lambdas (`=>`), nested `#* ... *#` comments, string interpolation (`${...}`), raw strings (`` `...` ``), numbers, exception classes, and all 12 built-in standard modules (`asyncio`, `json`, `fs`, etc.).
- **Live Diagnostics:** Real-time parser syntax error squiggles while typing powered by `zera --check --json <file>` (without compiling or executing code).
- **Language Configuration:** Auto-closing brackets/quotes/comments, block folding, and automatic `: ... end` indentation.
- **Snippets & Commands:** Code snippets (`fn`, `afn`, `lam`, `class`, `do`, `match`, `for`, `while`, `if`, `try`), **Zera: Run Current File**, and **Zera: Check Current File**.

## Packaging & Installing
```bash
cd vscode
vsce package
code --install-extension zera-language-1.1.0.vsix
antigravity --install-extension zera-language-1.1.0.vsix
```
