# Zera Language Extension (VS Code & Antigravity)

Official editor support for the **Zera Programming Language** (`.zera`), compatible with both **Visual Studio Code** and **Antigravity IDE**.

## Features
- **Syntax Highlighting:** TextMate grammar covering keywords (`do`, `while`, `match`, `case`, `default`, `fn`, `class`, `try/catch/finally`), nested `#* ... *#` comments, string interpolation (`${...}`), raw strings (`` `...` ``), numbers, and built-ins.
- **Language Configuration:** Auto-closing brackets/quotes/comments, block folding, and automatic `: ... end` indentation.
- **Snippets & Run Command:** Code snippets (`fn`, `class`, `do`, `match`, `for`, `while`, `if`, `try`) and **Zera: Run Current File**.

## Packaging & Installing
```bash
cd vscode
vsce package
code --install-extension zera-language-1.0.0.vsix
antigravity-ide --install-extension zera-language-1.0.0.vsix
```
