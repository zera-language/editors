const vscode = require("vscode");
const fs = require("fs");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

let tempCheckCounter = 0;

/**
 * Converts a CLI JSON diagnostic entry into a VS Code `Diagnostic` clamped to `doc`.
 */
function toVsCodeDiagnostic(doc, item) {
  const maxLine = Math.max(0, doc.lineCount - 1);
  const line = Math.min(Math.max(0, (item.line || 1) - 1), maxLine);
  const lineText = doc.lineAt(line).text;
  const startCol = Math.min(Math.max(0, (item.column || 1) - 1), lineText.length);
  const length = Math.max(1, item.length || 1);
  const endCol = Math.min(lineText.length, startCol + length);

  const range = new vscode.Range(line, startCol, line, Math.max(startCol, endCol));
  const severity =
    item.severity === "warning"
      ? vscode.DiagnosticSeverity.Warning
      : vscode.DiagnosticSeverity.Error;

  const diag = new vscode.Diagnostic(range, item.message || "Zera syntax error", severity);
  diag.source = "zera";
  if (item.kind) diag.code = item.kind;
  return diag;
}

/**
 * Creates a debounced live diagnostics controller backed by `zera --check --json <file>`.
 */
function createDiagnosticsController(resolveExecutable) {
  const collection = vscode.languages.createDiagnosticCollection("zera");
  const pendingTimers = new Map();
  const activeChecks = new Map();

  function isEnabled(doc) {
    const cfg = vscode.workspace.getConfiguration("zera", doc ? doc.uri : undefined);
    return cfg.get("diagnostics.enable", true);
  }

  function removeTempFile(tempPath) {
    if (!tempPath) return;
    try {
      fs.unlinkSync(tempPath);
    } catch (_) {}
  }

  function cancelPending(key) {
    const timer = pendingTimers.get(key);
    if (timer) {
      clearTimeout(timer);
      pendingTimers.delete(key);
    }
    const active = activeChecks.get(key);
    if (active) {
      active.cancelled = true;
      try {
        active.proc.kill();
      } catch (_) {}
      removeTempFile(active.tempPath);
      activeChecks.delete(key);
    }
  }

  function runCheck(doc, notifyOnMissingExe = false) {
    if (!doc || doc.languageId !== "zera") return;
    if (doc.uri.scheme !== "file" && doc.uri.scheme !== "untitled") return;

    const key = doc.uri.toString();
    cancelPending(key);

    if (!isEnabled(doc)) {
      collection.delete(doc.uri);
      return;
    }

    const exe = resolveExecutable(doc);
    let targetPath = doc.fileName;
    let tempPath = null;
    if (doc.isDirty || doc.uri.scheme !== "file") {
      tempPath = path.join(os.tmpdir(), `zera_check_${process.pid}_${++tempCheckCounter}.zera`);
      try {
        fs.writeFileSync(tempPath, doc.getText(), "utf8");
        targetPath = tempPath;
      } catch (_) {
        removeTempFile(tempPath);
        return;
      }
    }

    const cwd = doc.uri.scheme === "file" ? path.dirname(doc.fileName) : undefined;
    const versionAtLaunch = doc.version;

    const proc = spawn(exe, ["--check", "--json", targetPath], {
      cwd,
      shell: false,
      windowsHide: true,
    });

    const state = { proc, cancelled: false, tempPath };
    activeChecks.set(key, state);

    let stdout = "";
    proc.stdout.setEncoding("utf8");
    proc.stdout.on("data", (chunk) => {
      stdout += chunk;
    });

    proc.on("error", (err) => {
      if (activeChecks.get(key) === state) activeChecks.delete(key);
      removeTempFile(tempPath);
      if (state.cancelled) return;
      if (notifyOnMissingExe) {
        vscode.window.showWarningMessage(
          `Unable to run Zera checker ('${exe}'): ${err.message}`
        );
      }
    });

    proc.on("close", () => {
      if (activeChecks.get(key) === state) activeChecks.delete(key);
      removeTempFile(tempPath);
      if (state.cancelled || doc.isClosed || doc.version !== versionAtLaunch) return;

      const trimmed = stdout.trim();
      if (!trimmed) {
        collection.delete(doc.uri);
        return;
      }

      try {
        const items = JSON.parse(trimmed);
        if (!Array.isArray(items)) return;
        collection.set(
          doc.uri,
          items.map((item) => toVsCodeDiagnostic(doc, item))
        );
      } catch (_) {
        // Ignore partial or non-JSON output cleanly.
      }
    });
  }

  function scheduleCheck(doc) {
    if (!doc || doc.languageId !== "zera") return;
    if (!isEnabled(doc)) {
      collection.delete(doc.uri);
      return;
    }

    const key = doc.uri.toString();
    cancelPending(key);

    const cfg = vscode.workspace.getConfiguration("zera", doc.uri);
    const delayMs = Math.max(50, Number(cfg.get("diagnostics.delayMs", 250)) || 250);
    const timer = setTimeout(() => {
      pendingTimers.delete(key);
      runCheck(doc, false);
    }, delayMs);
    pendingTimers.set(key, timer);
  }

  function clearDocument(doc) {
    if (!doc) return;
    const key = doc.uri.toString();
    cancelPending(key);
    collection.delete(doc.uri);
  }

  function checkAllOpen() {
    for (const doc of vscode.workspace.textDocuments) {
      if (doc.languageId === "zera") runCheck(doc, false);
    }
  }

  function dispose() {
    for (const key of pendingTimers.keys()) cancelPending(key);
    for (const key of activeChecks.keys()) cancelPending(key);
    collection.dispose();
  }

  return {
    collection,
    runCheck,
    scheduleCheck,
    clearDocument,
    checkAllOpen,
    dispose,
  };
}

module.exports = { createDiagnosticsController };
