import { montarCodigo, nomeClasse, nomeModulo } from "./convencoes.js";

const ACOES_COM_NAO_ENCONTRADO = new Set(["buscar_por_id", "atualizar", "excluir"]);
const ACOES_COM_TRANSACAO = new Set(["criar", "atualizar", "excluir"]);

function parametrosDaRota(rota) {
    return (Array.isArray(rota.parametros) ? rota.parametros : [])
        .filter((parametro) => parametro && parametro.nome)
        .map((parametro) => parametro.nome);
}

function camposDaEntrada(rota) {
    return rota.entrada && Array.isArray(rota.entrada.campos) ? rota.entrada.campos : [];
}

function parametrosDaFuncao(rota, acao) {
    const parametros = [...parametrosDaRota(rota)];
    if (ACOES_COM_NAO_ENCONTRADO.has(acao) && parametros.length === 0) parametros.push("id");
    camposDaEntrada(rota).forEach((campo) => {
        if (!parametros.includes(campo)) parametros.push(campo);
    });
    return parametros;
}

function colunasOpcionais(personagem) {
    const colunas = personagem.tabela && Array.isArray(personagem.tabela.colunas)
        ? personagem.tabela.colunas
        : [];
    return new Set(colunas.filter((coluna) => coluna.obrigatorio === false).map((coluna) => coluna.nome));
}

// Em Python, parâmetros com valor padrão precisam vir depois dos demais.
function assinaturaDoServico(rota, parametros, opcionais) {
    const daRota = new Set(parametrosDaRota(rota));
    const campos = new Set(camposDaEntrada(rota));
    const temPadrao = (nome) => campos.has(nome) && !daRota.has(nome) && opcionais.has(nome);
    return [
        "self",
        ...parametros.filter((nome) => !temPadrao(nome)),
        ...parametros.filter(temPadrao).map((nome) => `${nome}=None`)
    ].join(", ");
}

function chamadaRepositorio(nomeFuncao, parametros) {
    return `self.repo.${nomeFuncao}(${parametros.join(", ")})`;
}

function linhasNaoEncontrado(classeErro) {
    return [
        "if resultado is None or resultado is False:",
        [`raise ${classeErro}()`]
    ];
}

function corpoDoMetodo(acao, chamada, classeErro) {
    const verificacao = ACOES_COM_NAO_ENCONTRADO.has(acao) ? linhasNaoEncontrado(classeErro) : [];

    if (!ACOES_COM_TRANSACAO.has(acao)) {
        if (verificacao.length === 0) return [`return ${chamada}`];
        return [`resultado = ${chamada}`, ...verificacao, "return resultado"];
    }

    return [
        "try:",
        [
            `resultado = ${chamada}`,
            ...verificacao,
            "self.repo.db.commit()",
            "return resultado"
        ],
        "except Exception:",
        [
            "self.repo.db.rollback()",
            "raise"
        ]
    ];
}

function gerarMetodo(rota, classeErro, opcionais) {
    const nomeFuncao = rota.funcao.nome;
    const acao = rota.funcao.consulta.acao;
    const parametros = parametrosDaFuncao(rota, acao);
    // A chamada ao repositório mantém a ordem original, pois é posicional.
    const chamada = chamadaRepositorio(nomeFuncao, parametros);

    return [
        `def ${nomeFuncao}(${assinaturaDoServico(rota, parametros, opcionais)}):`,
        corpoDoMetodo(acao, chamada, classeErro)
    ];
}

function gerarServico(personagem) {
    const modulo = nomeModulo(personagem);
    const classe = nomeClasse(personagem);
    const nomeRepositorio = `${classe}Repository`;
    const nomeErro = `${classe}NaoEncontradoError`;
    const rotas = Array.isArray(personagem.rotas) ? personagem.rotas : [];
    const rotasValidas = rotas.filter((rota) => rota && rota.funcao && rota.funcao.nome && rota.funcao.consulta);
    const precisaErro = rotasValidas.some((rota) => ACOES_COM_NAO_ENCONTRADO.has(rota.funcao.consulta.acao));
    const opcionais = colunasOpcionais(personagem);
    const metodos = rotasValidas.flatMap((rota) => ["", ...gerarMetodo(rota, nomeErro, opcionais)]);

    const codigo = montarCodigo([
        precisaErro && `from app.core.erros import ${nomeErro}`,
        `from app.${modulo}.${modulo}_repository import ${nomeRepositorio}`,
        "",
        "",
        `class ${classe}Service:`,
        [
            `def __init__(self, repo: ${nomeRepositorio}):`,
            ["self.repo = repo"],
            ...metodos
        ]
    ]);
    return `${codigo}\n`;
}

export function gerarServicos(contrato) {
    const personagens = Array.isArray(contrato.personagens) ? contrato.personagens : [];
    return Object.fromEntries(personagens.map((personagem) => {
        const modulo = nomeModulo(personagem);
        return [`app/${modulo}/${modulo}_service.py`, gerarServico(personagem)];
    }));
}