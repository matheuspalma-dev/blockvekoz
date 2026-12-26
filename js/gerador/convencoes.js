function valorPersonagem(personagem) {
    return typeof personagem === "object" && personagem !== null
        ? personagem.nome
        : personagem;
}

function palavras(personagem) {
    return String(valorPersonagem(personagem) || "")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .trim()
        .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
        .replace(/[^a-zA-Z0-9]+/g, " ")
        .split(/\s+/)
        .filter(Boolean);
}

export function nomeModulo(personagem) {
    return palavras(personagem).map((palavra) => palavra.toLowerCase()).join("_");
}

export function nomeClasse(personagem) {
    return palavras(personagem)
        .map((palavra) => palavra.charAt(0).toUpperCase() + palavra.slice(1).toLowerCase())
        .join("");
}

const INDENTACAO = "    ";

function linhasIndentadas(itens, nivel) {
    return itens.flatMap((item) => {
        if (Array.isArray(item)) return linhasIndentadas(item, nivel + 1);
        if (item === null || item === undefined || item === false) return [];
        return [item === "" ? "" : `${INDENTACAO.repeat(nivel)}${item}`];
    });
}

/**
 * Monta código Python a partir de uma lista de linhas sem espaços iniciais.
 * Cada lista aninhada representa um bloco um nível mais profundo.
 * "" gera linha em branco; null, undefined e false são ignorados.
 */
export function montarCodigo(itens) {
    return linhasIndentadas(itens, 0).join("\n");
}

export const TIPOS_COLUNA = Object.freeze({
    texto: Object.freeze({ sqlalchemy: "String", python: "str" }),
    inteiro: Object.freeze({ sqlalchemy: "Integer", python: "int" }),
    decimal: Object.freeze({ sqlalchemy: "Numeric", python: "Decimal" }),
    booleano: Object.freeze({ sqlalchemy: "Boolean", python: "bool" }),
    data: Object.freeze({ sqlalchemy: "Date", python: "date" }),
    data_hora: Object.freeze({ sqlalchemy: "DateTime", python: "datetime" })
});

export const ACOES_COM_ID = new Set(["buscar_por_id", "atualizar", "excluir"]);

export function rotasComFuncao(personagem) {
    return (Array.isArray(personagem.rotas) ? personagem.rotas : [])
        .filter((rota) => rota && rota.funcao && rota.funcao.nome && rota.funcao.consulta);
}

// Parâmetros que o controller recebe fora do corpo da requisição.
export function parametrosDeUrl(rota) {
    const parametros = (Array.isArray(rota.parametros) ? rota.parametros : [])
        .filter((parametro) => parametro && parametro.nome);
    if (parametros.length === 0 && ACOES_COM_ID.has(rota.funcao.consulta.acao)) {
        return [{ nome: "id", tipo: "inteiro" }];
    }
    return parametros;
}

/**
 * Agrupa os DTOs das rotas pelo conjunto de campos, para que cada rota receba
 * e devolva exatamente os campos marcados nela. propriedade: "entrada" | "saida".
 */
export function dtosDoPersonagem(personagem, propriedade) {
    const classe = nomeClasse(personagem);
    const sufixo = propriedade === "entrada" ? "Entrada" : "Saida";
    const ehCriar = (rota) => Number(rota.funcao.consulta.acao === "criar");
    const porRota = new Map();
    const porCampos = new Map();

    rotasComFuncao(personagem)
        .filter((rota) => rota[propriedade] && Array.isArray(rota[propriedade].campos))
        // A rota de registrar, se houver, fica com o nome sem sufixo de função.
        .sort((a, b) => ehCriar(b) - ehCriar(a))
        .forEach((rota) => {
            const daUrl = new Set(propriedade === "entrada" ? parametrosDeUrl(rota).map((p) => p.nome) : []);
            const campos = [...new Set(rota[propriedade].campos)].filter((campo) => !daUrl.has(campo));
            const chave = JSON.stringify([...campos].sort());
            if (!porCampos.has(chave)) {
                const nome = porCampos.size === 0
                    ? `${classe}${sufixo}`
                    : `${classe}${nomeClasse(rota.funcao.nome)}${sufixo}`;
                porCampos.set(chave, { nome, campos });
            }
            porRota.set(rota, porCampos.get(chave).nome);
        });

    return { porRota, classes: [...porCampos.values()] };
}

export const ACOES_CONSULTA = Object.freeze({
    listar: Object.freeze({ codigoSucesso: 200 }),
    buscar_por_id: Object.freeze({ codigoSucesso: 200 }),
    criar: Object.freeze({ codigoSucesso: 201 }),
    atualizar: Object.freeze({ codigoSucesso: 200 }),
    excluir: Object.freeze({ codigoSucesso: 204 })
});