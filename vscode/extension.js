const vscode = require("vscode");
const fs = require("fs");
const path = require("path");
const { createDiagnosticsController } = require("./diagnostics");

let terminal = null;

function resolveZeraExecutable(doc) {
  const cfg = vscode.workspace.getConfiguration("zera", doc ? doc.uri : undefined);
  let configured = (cfg.get("executablePath") || "zera").trim();

  const folders = [];
  if (doc && doc.uri && doc.uri.scheme === "file") {
    const ws = vscode.workspace.getWorkspaceFolder(doc.uri);
    if (ws) folders.push(ws.uri.fsPath);
  }
  if (vscode.workspace.workspaceFolders) {
    for (const f of vscode.workspace.workspaceFolders) {
      if (!folders.includes(f.uri.fsPath)) folders.push(f.uri.fsPath);
    }
  }

  if (configured !== "" && configured !== "zera") {
    if (folders.length > 0 && configured.includes("${workspaceFolder}")) {
      configured = configured.replace(/\$\{workspaceFolder\}/g, folders[0]);
    }
    return configured;
  }

  const exeName = process.platform === "win32" ? "zera.exe" : "zera";
  for (const root of folders) {
    const localBin = path.join(root, "build", "bin", exeName);
    if (fs.existsSync(localBin)) {
      return localBin;
    }
  }
  return "zera";
}

function activate(context) {
  const diagnostics = createDiagnosticsController(resolveZeraExecutable);
  diagnostics.checkAllOpen();

  context.subscriptions.push(
    diagnostics,
    vscode.window.onDidCloseTerminal((closed) => {
      if (closed === terminal) terminal = null;
    }),
    vscode.workspace.onDidOpenTextDocument((doc) => diagnostics.runCheck(doc, false)),
    vscode.workspace.onDidSaveTextDocument((doc) => diagnostics.runCheck(doc, false)),
    vscode.workspace.onDidChangeTextDocument((ev) => diagnostics.scheduleCheck(ev.document)),
    vscode.workspace.onDidCloseTextDocument((doc) => diagnostics.clearDocument(doc)),
    vscode.workspace.onDidChangeConfiguration((ev) => {
      if (ev.affectsConfiguration("zera")) diagnostics.checkAllOpen();
    }),
    vscode.commands.registerCommand("zera.checkFile", () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.document.languageId !== "zera") {
        vscode.window.showInformationMessage("Open a .zera file to check it.");
        return;
      }
      diagnostics.runCheck(editor.document, true);
    }),
    vscode.commands.registerCommand("zera.runFile", async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.document.languageId !== "zera") {
        vscode.window.showInformationMessage("Open a .zera file to run it.");
        return;
      }
      if (editor.document.isDirty) {
        await editor.document.save();
      }
      const exe = resolveZeraExecutable(editor.document);
      const filePath = editor.document.fileName;
      if (!terminal) {
        terminal = vscode.window.createTerminal("Zera");
      }
      terminal.show(true);
      const quotedExe = exe.includes(" ") ? `"${exe}"` : exe;
      const quotedFile = filePath.includes(" ") ? `"${filePath}"` : filePath;
      terminal.sendText(`${quotedExe} ${quotedFile}`);
    })
  );
}

function deactivate() {}

module.exports = { activate, deactivate };
