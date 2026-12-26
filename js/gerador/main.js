import { montarCodigo, nomeModulo } from "./convencoes.js";
import { gerarModelos } from "./modelos.js";

export function gerarMain(contrato) {
    const personagens = Array.isArray(contrato.personagens) ? contrato.personagens : [];
    const modulos = personagens.map((personagem) => nomeModulo(personagem));
    const temModulos = modulos.length > 0;
    // Tabelas de ligação não são importadas por nenhum model.
    const associacoes = Object.keys(gerarModelos(contrato))
        .filter((caminho) => caminho.endsWith("_association.py"))
        .map((caminho) => {
            const [, modulo, arquivo] = caminho.split("/");
            return `from app.${modulo} import ${arquivo.replace(/\.py$/, "")}  # noqa: F401`;
        });

    const codigo = montarCodigo([
        temModulos && "# Todos os models são importados antes de qualquer uso de Base.metadata,",
        temModulos && "# para que as tabelas alvo das chaves estrangeiras já estejam registradas.",
        ...modulos.map((modulo) => `from app.${modulo} import ${modulo}_model  # noqa: F401`),
        ...associacoes,
        temModulos && "",
        "from fastapi import FastAPI",
        "",
        "from app.core.erros import registrar_handlers",
        ...modulos.map((modulo) => `from app.${modulo}.${modulo}_controller import router as ${modulo}_router`),
        "",
        "",
        "app = FastAPI()",
        "registrar_handlers(app)",
        temModulos && "",
        ...modulos.map((modulo) => `app.include_router(${modulo}_router)`)
    ]);

    return { "app/main.py": `${codigo}\n` };
}