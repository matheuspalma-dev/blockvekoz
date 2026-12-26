import {
    dtosDoPersonagem, montarCodigo, nomeClasse, nomeModulo,
    parametrosDeUrl, rotasComFuncao, TIPOS_COLUNA
} from "./convencoes.js";

// O FastAPI não aceita prefixo terminado em "/".
function prefixoDoRouter(personagem) {
    const limpo = String(personagem.prefixo || "").trim().replace(/^\/+|\/+$/g, "");
    return limpo ? `/${limpo}` : "";
}

function caminhoDaRota(rota, prefixo) {
    const caminho = String(rota.caminho || "").trim();
    if (!caminho) return prefixo ? "" : "/";
    return caminho.startsWith("/") ? caminho : `/${caminho}`;
}

function parametrosDaRota(rota, imports) {
    return parametrosDeUrl(rota)
        .map((parametro) => {
            const convencao = TIPOS_COLUNA[parametro.tipo] || TIPOS_COLUNA.inteiro;
            if (convencao.python === "Decimal") imports.add("from decimal import Decimal");
            if (convencao.python === "date") imports.add("from datetime import date");
            if (convencao.python === "datetime") imports.add("from datetime import datetime");
            return { nome: parametro.nome, tipo: convencao.python };
        });
}

function respostaModelo(rota, classeSaida) {
    if (!rota.saida) return null;
    return rota.saida.lista ? `list[${classeSaida}]` : classeSaida;
}

function chamadaService(rota, parametros) {
    const argumentos = parametros.map((parametro) => `${parametro.nome}=${parametro.nome}`);
    if (rota.entrada) argumentos.push("**dados.model_dump()");
    return `service.${rota.funcao.nome}(${argumentos.join(", ")})`;
}

function gerarRota(rota, classe, modulo, imports, entradas, saidas, prefixo) {
    const parametros = parametrosDaRota(rota, imports);
    const responseModel = respostaModelo(rota, saidas.porRota.get(rota) || `${classe}Saida`);
    const metodo = String(rota.metodo || "GET").toLowerCase();
    const assinatura = [
        ...parametros.map((parametro) => `${parametro.nome}: ${parametro.tipo}`),
        rota.entrada ? `dados: ${entradas.porRota.get(rota) || `${classe}Entrada`}` : null,
        `service: ${classe}Service = Depends(get_${modulo}_service)`
    ].filter(Boolean).join(", ");
    const chamada = chamadaService(rota, parametros);
    const corpo = Number(rota.codigo_sucesso) === 204
        ? [chamada, "return Response(status_code=204)"]
        : [`return ${chamada}`];

    return montarCodigo([
        `@router.${metodo}(`,
        [
            `${JSON.stringify(caminhoDaRota(rota, prefixo))},`,
            responseModel && `response_model=${responseModel},`,
            `status_code=${Number(rota.codigo_sucesso) || 200},`,
            `name=${JSON.stringify(`${modulo}.${rota.funcao.nome}`)},`
        ],
        ")",
        `def ${rota.funcao.nome}(${assinatura}):`,
        corpo
    ]);
}

function gerarController(personagem) {
    const modulo = nomeModulo(personagem);
    const classe = nomeClasse(personagem);
    const prefixo = prefixoDoRouter(personagem);
    const entradas = dtosDoPersonagem(personagem, "entrada");
    const saidas = dtosDoPersonagem(personagem, "saida");
    const importsTipos = new Set();
    // Caminhos fixos vêm antes dos com {parâmetro}, senão "todos" cairia em "{id}".
    const temParametro = (rota) => Number(String(rota.caminho || "").includes("{"));
    const rotasGeradas = [...rotasComFuncao(personagem)]
        .sort((a, b) => temParametro(a) - temParametro(b))
        .map((rota) => gerarRota(rota, classe, modulo, importsTipos, entradas, saidas, prefixo))
        .join("\n\n");
    const importsSchema = [...entradas.classes, ...saidas.classes].map((dto) => dto.nome).join(", ");

    const cabecalho = montarCodigo([
        ...[...importsTipos].sort(),
        importsTipos.size > 0 && "",
        "from fastapi import APIRouter, Depends, Response",
        "from sqlalchemy.orm import Session",
        "",
        "from app.core.database import get_db",
        `from app.${modulo}.${modulo}_repository import ${classe}Repository`,
        importsSchema !== "" && `from app.${modulo}.${modulo}_schema import ${importsSchema}`,
        `from app.${modulo}.${modulo}_service import ${classe}Service`,
        "",
        `router = APIRouter(prefix=${JSON.stringify(prefixo)})`,
        "",
        "",
        `def get_${modulo}_service(db: Session = Depends(get_db)) -> ${classe}Service:`,
        [`return ${classe}Service(${classe}Repository(db))`]
    ]);

    return `${cabecalho}\n\n\n${rotasGeradas}\n`;
}

export function gerarControllers(contrato) {
    const personagens = Array.isArray(contrato.personagens) ? contrato.personagens : [];
    return Object.fromEntries(personagens.map((personagem) => {
        const modulo = nomeModulo(personagem);
        return [`app/${modulo}/${modulo}_controller.py`, gerarController(personagem)];
    }));
}