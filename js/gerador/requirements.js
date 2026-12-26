import { VERSOES } from "./versoes.js";

const DEPENDENCIAS_BASE = ["fastapi", "uvicorn", "sqlalchemy", "pydantic", "python-dotenv"];

function normalizarDependencia(dependencia) {
    const nome = String(dependencia || "").trim().toLowerCase();
    return nome === "psycopg" ? "psycopg[binary]" : nome;
}

function linhaDependencia(nome) {
    return VERSOES[nome] ? `${nome}==${VERSOES[nome]}` : nome;
}

export function gerarRequirements(contrato) {
    const projeto = contrato && contrato.projeto ? contrato.projeto : {};
    const tipoBanco = projeto.banco && projeto.banco.tipo;
    const driver = tipoBanco === "mysql" ? "pymysql" : "psycopg[binary]";
    const extras = Array.isArray(projeto.dependencias) ? projeto.dependencias : [];
    const incluidos = new Set([...DEPENDENCIAS_BASE, driver]);

    const extrasOrdenados = [...new Set(extras.map(normalizarDependencia).filter(Boolean))]
        .filter((dependencia) => !incluidos.has(dependencia))
        .sort((a, b) => a.localeCompare(b));

    return [...DEPENDENCIAS_BASE, driver, ...extrasOrdenados]
        .map(linhaDependencia)
        .join("\n") + "\n";
}
