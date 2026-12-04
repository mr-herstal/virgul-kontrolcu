const vscode = require('vscode');

const YAYGIN_ANAHTAR_KELIMELER = new Set([
    // JS / TS / Java / C / C++ / C# / Go / Rust / PHP
    'if', 'else', 'elif', 'for', 'foreach', 'while', 'do', 'switch', 'case', 'default',
    'return', 'break', 'continue', 'throw', 'try', 'catch', 'finally',
    'const', 'let', 'var', 'function', 'async', 'await', 'yield', 'class', 'struct',
    'enum', 'interface', 'type', 'extends', 'implements', 'import', 'export', 'from',
    'as', 'in', 'of', 'new', 'typeof', 'instanceof', 'void', 'delete', 'this', 'super',
    'public', 'private', 'protected', 'static', 'readonly', 'final', 'override',
    'def', 'lambda', 'pass', 'with', 'raise', 'assert', 'global', 'nonlocal', 'and', 'or', 'not',
    'fn', 'pub', 'mut', 'use', 'mod', 'match', 'loop', 'where', 'impl', 'trait',
    'package', 'func', 'defer', 'select', 'chan', 'go',
    'echo', 'print', 'println', 'namespace', 'using', 'include'
]);

/**
 * Kod içindeki string içeriklerini maskeleyerek (uzunluğu koruyarak)
 * string içindeki boşlukların virgül hatası sanılmasını engeller.
 */
function stringleriMaskele(line) {
    return line.replace(/(["'`])(?:\\.|(?!\1)[^\r\n])*\1/g, (match) => {
        if (match.length <= 2) return match;
        return match[0] + 'x'.repeat(match.length - 2) + match[match.length - 1];
    });
}

function yorumSatiriMi(trimmedLine) {
    return (
        !trimmedLine ||
        trimmedLine.startsWith('//') ||
        trimmedLine.startsWith('#') ||
        trimmedLine.startsWith('--') ||
        trimmedLine.startsWith('/*') ||
        trimmedLine.startsWith('*') ||
        trimmedLine.startsWith('*/') ||
        trimmedLine.startsWith('<!--') ||
        trimmedLine.startsWith(';')
    );
}

function virgulleriTara(document) {
    const diagnostics = [];
    const rawText = document.getText();
    const lines = rawText.split(/\r?\n/);

    // 1. Satır sonu eksik virgül kontrolü (liste, dizi, obje, argüman satırları)
    for (let i = 0; i < lines.length - 1; i++) {
        const currentRaw = lines[i];
        const nextRaw = lines[i + 1];

        const currentTrimmed = currentRaw.trim();
        const nextTrimmed = nextRaw.trim();

        if (yorumSatiriMi(currentTrimmed) || yorumSatiriMi(nextTrimmed)) {
            continue;
        }

        const currentMasked = stringleriMaskele(currentTrimmed);
        const nextMasked = stringleriMaskele(nextTrimmed);

        // Satır sonunda blok açma, operatör, virgül, noktalı virgül veya iki nokta varsa virgül gerekmiyor olabilir
        const satirSonuUygun =
            /[\w$'"`\]\)}]$/.test(currentMasked) &&
            !/[,\{\[\(:=+\-*/&|?<>!;]$/.test(currentMasked) &&
            !/\b(return|else|try|do|finally|import|export|from|package|using|namespace|include)\b/.test(currentMasked);

        // Sonraki satır yeni bir değer/eleman/anahtar gibi başlıyor ve kapanış/devam operatörüyle başlamıyorsa
        const sonrakiSatirYeniEleman =
            /^[\w$'"`\[{]/.test(nextMasked) &&
            !/^(else\b|elif\b|catch\b|finally\b|except\b|where\b|\)|\}|\]|;|\.|->|=>|::|\?)/.test(nextMasked) &&
            !/^(def |fn |func |class |struct |enum |interface |if |for |while |switch |match )/.test(nextMasked);

        // Satır içi tek satırlık atama/ifade değil, çoklu liste içinde alt satıra geçiş şüphesi
        const tekSatirIfadeGibi =
            /^\s*(const|let|var|int|float|double|string|bool|char|auto|val|var)\s+[\w$]+\s*=/.test(currentTrimmed) &&
            !currentTrimmed.endsWith(',');

        if (satirSonuUygun && sonrakiSatirYeniEleman && !tekSatirIfadeGibi) {
            const startCol = Math.max(0, currentRaw.search(/\S/));
            const range = new vscode.Range(i, startCol, i, currentRaw.length);

            const diag = new vscode.Diagnostic(
                range,
                'Eksik virgül şüphesi: Satır sonunda virgül (,) unutulmuş olabilir.',
                vscode.DiagnosticSeverity.Warning
            );
            diag.source = 'Virgül Kontrolcü';
            diag.code = 'MISSING_COMMA_EOL';
            diagnostics.push(diag);
        }
    }

    // 2. Aynı satır içinde virgül unutulmuş ardışık öğeler (örn: [1 2], fn("a" "b"), { a: 1 b: 2 })
    const tokenPattern = /(["'`][^"'`\r\n]*["'`]|\b\d+(?:\.\d+)?\b|\b[A-Za-z_][\w]*\b)/g;

    for (let i = 0; i < lines.length; i++) {
        const line = lines[i];
        const trimmed = line.trim();
        if (yorumSatiriMi(trimmed)) continue;

        // Satırda atama operatörü, kıyaslama veya fonksiyon tanımı varsa yanlış alarm riskini azalt
        if (/(=>|==|!=|<=|>=|\+=|-=|\*=|\/=|&&|\|\|)/.test(trimmed)) {
            continue;
        }

        const maskedLine = stringleriMaskele(line);
        const tokens = [];
        tokenPattern.lastIndex = 0;

        let match;
        while ((match = tokenPattern.exec(maskedLine)) !== null) {
            tokens.push({
                value: match[0],
                start: match.index,
                end: match.index + match[0].length
            });
        }

        for (let t = 0; t < tokens.length - 1; t++) {
            const a = tokens[t];
            const b = tokens[t + 1];

            const aLower = a.value.toLowerCase();
            const bLower = b.value.toLowerCase();

            if (
                YAYGIN_ANAHTAR_KELIMELER.has(aLower) ||
                YAYGIN_ANAHTAR_KELIMELER.has(bLower)
            ) {
                continue;
            }

            // İki token arasında virgül, nokta, iki nokta, operatör veya parantez yoksa
            const aradaKalan = maskedLine.slice(a.end, b.start);
            if (/^\s+$/.test(aradaKalan)) {
                // Obje key: value yapısını atla (örn: key: value)
                const sonrakiKarakter = maskedLine.slice(b.end).trimStart();
                if (sonrakiKarakter.startsWith(':')) {
                    continue;
                }

                // Sadece parantez/köşeli parantez/süslü parantez içindeki sıralı elemanlarda daha kesin uyarı ver
                const solTaraf = maskedLine.slice(0, a.start);
                const acikParantez = (solTaraf.match(/[\(\[\{]/g) || []).length;
                const kapaliParantez = (solTaraf.match(/[\)\]\}]/g) || []).length;

                if (acikParantez > kapaliParantez) {
                    const range = new vscode.Range(i, a.start, i, b.end);
                    const diag = new vscode.Diagnostic(
                        range,
                        `Eksik virgül şüphesi: "${a.value}" ve "${b.value}" arasında virgül (,) eksik olabilir.`,
                        vscode.DiagnosticSeverity.Error
                    );
                    diag.source = 'Virgül Kontrolcü';
                    diag.code = 'MISSING_COMMA_INLINE';
                    diagnostics.push(diag);
                }
            }
        }
    }

    return diagnostics;
}

function activate(context) {
    const diagnosticCollection = vscode.languages.createDiagnosticCollection('virgulKontrolcuEvrensel');
    const outputChannel = vscode.window.createOutputChannel('Virgül Kontrolcü');

    context.subscriptions.push(diagnosticCollection, outputChannel);

    function taraVeYazdir(document) {
        if (!document || document.uri.scheme !== 'file') {
            return;
        }

        const issues = virgulleriTara(document);
        diagnosticCollection.set(document.uri, issues);

        const saat = new Date().toLocaleTimeString('tr-TR');
        outputChannel.clear();

        if (issues.length === 0) {
            outputChannel.appendLine(`[${saat}] [${document.languageId}] ${document.fileName} -> Eksik virgül bulunamadı.`);
            return;
        }

        outputChannel.appendLine(`[${saat}] [${document.languageId}] ${document.fileName} -> ${issues.length} şüpheli virgül bulundu:`);
        issues.forEach((issue, index) => {
            const satir = issue.range.start.line + 1;
            const sutun = issue.range.start.character + 1;
            outputChannel.appendLine(`  ${index + 1}. Satır ${satir}, Sütun ${sutun}: ${issue.message}`);
        });
    }

    if (vscode.window.activeTextEditor) {
        taraVeYazdir(vscode.window.activeTextEditor.document);
    }

    context.subscriptions.push(
    vscode.commands.registerCommand('virgulKontrolcu.tara', () => {
        const editor = vscode.window.activeTextEditor;
        if (!editor) {
            vscode.window.showWarningMessage('Önce açık bir dosya seç.');
            return;
        }
        taraVeYazdir(editor.document);
        outputChannel.show(true);
    })
);

    context.subscriptions.push(
        vscode.commands.registerCommand('virgulKontrolcu.tara', () => {
            const editor = vscode.window.activeTextEditor;
            if (!editor) {
                vscode.window.showWarningMessage('Önce açık bir dosya seç.');
                return;
            }
            taraVeYazdir(editor.document);
            outputChannel.show(true);
        })
    );
}

function deactivate() {}

module.exports = {
    activate,
    deactivate
};