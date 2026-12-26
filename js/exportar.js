export async function empacotarZip(mapaDeArquivos) {
    if (!mapaDeArquivos || typeof mapaDeArquivos !== "object" || Array.isArray(mapaDeArquivos)) {
        throw new TypeError("O mapa de arquivos deve ser um objeto.");
    }
    if (typeof window.JSZip !== "function") {
        throw new Error("A biblioteca JSZip não foi carregada.");
    }

    const zip = new window.JSZip();
    Object.entries(mapaDeArquivos).forEach(([caminho, conteudo]) => {
        zip.file(caminho, String(conteudo ?? ""));
    });
    return zip.generateAsync({ type: "blob" });
}

export function baixarArquivo(blob, nome) {
    if (!(blob instanceof Blob)) {
        throw new TypeError("O arquivo para download precisa ser um Blob.");
    }

    const urlTemporaria = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = urlTemporaria;
    link.download = nome;
    document.body.appendChild(link);
    link.click();
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(urlTemporaria), 1000);
}
