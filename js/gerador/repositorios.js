import { montarCodigo, nomeClasse, nomeModulo, TIPOS_COLUNA } from "./convencoes.js";

function obterTabela(personagem) {
    return personagem && personagem.tabela ? personagem.tabela : {};
}

function criarIndiceTabelas(personagens) {
    const indice = new Map();
    personagens.forEach((personagem) => {
        const tabela = obterTabela(personagem);
        indice.set(personagem.nome, personagem);
        indice.set(tabela.nome || personagem.nome, personagem);
    });
    return indice;
}

function colunasPorNome(personagem) {
    const tabela = obterTabela(personagem);
    const colunas = Array.isArray(tabela.colunas) ? tabela.colunas : [];
    const indice = new Map(colunas.map((coluna) => [coluna.nome, coluna]));
    if (!indice.has("id")) indice.set("id", { nome: "id", tipo: "inteiro", obrigatorio: true });
    return indice;
}

function tipoPython(tipo, imports) {
    const convencao = TIPOS_COLUNA[tipo] || TIPOS_COLUNA.inteiro;
    if (convencao.python === "Decimal") imports.add("from decimal import Decimal");
    if (convencao.python === "date") imports.add("from datetime import date");
    if (convencao.python === "datetime") imports.add("from datetime import datetime");
    return convencao.python;
}

function parametrosRota(rota, imports) {
    const parametros = Array.isArray(rota.parametros) ? rota.parametros : [];
    return parametros
        .filter((parametro) => parametro && parametro.nome)
        .map((parametro) => ({
            nome: parametro.nome,
            tipo: tipoPython(parametro.tipo, imports)
        }));
}

function camposEntrada(rota, colunas, imports) {
    const entrada = rota.entrada;
    if (!entrada || !Array.isArray(entrada.campos)) return [];
    return entrada.campos.map((nome) => {
        const coluna = colunas.get(nome) || { nome, tipo: "inteiro" };
        return { nome, tipo: tipoPython(coluna.tipo, imports) };
    });
}

function assinatura(parametros, campos, acao) {
    const nomes = new Set();
    const partes = [];
    parametros.forEach((parametro) => {
        if (!nomes.has(parametro.nome)) {
            partes.push(`${parametro.nome}: ${parametro.tipo}`);
            nomes.add(parametro.nome);
        }
    });
    if (["buscar_por_id", "atualizar", "excluir"].includes(acao) && partes.length === 0) {
        partes.push("id: int");
        nomes.add("id");
    }
    campos.forEach((campo) => {
        if (!nomes.has(campo.nome)) {
            const parcial = acao === "atualizar" ? " | None = None" : "";
            partes.push(`${campo.nome}: ${campo.tipo}${parcial}`);
            nomes.add(campo.nome);
        }
    });
    return partes.length > 0 ? `, ${partes.join(", ")}` : "";
}

function parametroIdentificador(parametros) {
    return parametros.find((parametro) => parametro.nome === "id") || parametros[0] || { nome: "id" };
}

function comentarioMuitosParaMuitos(personagem, indiceTabelas) {
    const tabela = obterTabela(personagem);
    const relacionamentos = tabela.relacionamentos;
    if (!relacionamentos || !relacionamentos.ativo || !Array.isArray(relacionamentos.lista)) return [];

    return relacionamentos.lista
        .filter((relacao) => relacao.tipo === "muitos_para_muitos")
        .map((relacao) => {
            const alvo = indiceTabelas.get(relacao.tabela_alvo);
            const tabelaAlvo = obterTabela(alvo);
            const origem = tabela.nome || personagem.nome;
            const destino = tabelaAlvo.nome || relacao.tabela_alvo;
            const nomeLigacao = [origem, destino].sort().map(nomeModulo).join("_");
            return `# Tabela de ligação muitos-para-muitos: ${nomeLigacao}.`;
        });
}

// Devolve as linhas que carregam o registro na variável "item".
function linhasBuscaItem(classeModelo, identificador, exclusaoLogica) {
    if (!exclusaoLogica) return [`item = self.db.get(${classeModelo}, ${identificador})`];
    return [
        `statement = select(${classeModelo}).where(${classeModelo}.id == ${identificador}, ${classeModelo}.ativo.is_(True))`,
        "item = self.db.scalars(statement).first()"
    ];
}

// Devolve o corpo do método como lista de linhas, sem indentação.
// Listas aninhadas são blocos internos (ver montarCodigo).
function corpoConsulta(acao, classeModelo, tabela, parametros, campos) {
    const exclusaoLogica = Boolean(tabela.exclusao_logica);
    const identificador = parametroIdentificador(parametros).nome;
    const camposAtualizaveis = campos.filter((campo) => !parametros.some((parametro) => parametro.nome === campo.nome));

    if (acao === "listar") {
        return [
            `statement = select(${classeModelo})`,
            exclusaoLogica && `statement = statement.where(${classeModelo}.ativo.is_(True))`,
            "return list(self.db.scalars(statement))"
        ];
    }
    if (acao === "buscar_por_id") {
        if (!exclusaoLogica) return [`return self.db.get(${classeModelo}, ${identificador})`];
        return [
            ...linhasBuscaItem(classeModelo, identificador, true),
            "return item"
        ];
    }
    if (acao === "criar") {
        const argumentos = campos.map((campo) => `${campo.nome}=${campo.nome}`).join(", ");
        return [
            `item = ${classeModelo}(${argumentos})`,
            "self.db.add(item)",
            "self.db.flush()",
            "return item"
        ];
    }
    if (acao === "atualizar") {
        return [
            ...linhasBuscaItem(classeModelo, identificador, exclusaoLogica),
            "if item is None:",
            ["return None"],
            ...camposAtualizaveis.flatMap((campo) => [
                `if ${campo.nome} is not None:`,
                [`item.${campo.nome} = ${campo.nome}`]
            ]),
            "self.db.flush()",
            "return item"
        ];
    }
    if (acao === "excluir") {
        return [
            ...linhasBuscaItem(classeModelo, identificador, exclusaoLogica),
            "if item is None:",
            ["return False"],
            exclusaoLogica ? "item.ativo = False" : "self.db.delete(item)",
            "self.db.flush()",
            "return True"
        ];
    }
    return ["raise ValueError(\"Ação de consulta não suportada\")"];
}

function gerarRepositorio(personagem, indiceTabelas) {
    const tabela = obterTabela(personagem);
    const modulo = nomeModulo(personagem);
    const classeModelo = nomeClasse(personagem);
    const imports = new Set();
    const colunas = colunasPorNome(personagem);
    const rotas = Array.isArray(personagem.rotas) ? personagem.rotas : [];
    const metodos = rotas
        .filter((rota) => rota && rota.funcao && rota.funcao.nome && rota.funcao.consulta)
        .flatMap((rota) => {
            const acao = rota.funcao.consulta.acao;
            const parametros = parametrosRota(rota, imports);
            const campos = camposEntrada(rota, colunas, imports);
            return [
                "",
                `def ${rota.funcao.nome}(self${assinatura(parametros, campos, acao)}):`,
                corpoConsulta(acao, classeModelo, tabela, parametros, campos)
            ];
        });
    const comentarios = comentarioMuitosParaMuitos(personagem, indiceTabelas)
        .flatMap((comentario) => ["", comentario]);

    // "imports" só está completo depois que os métodos foram montados.
    const codigo = montarCodigo([
        ...[...imports].sort(),
        "from sqlalchemy import select",
        "from sqlalchemy.orm import Session",
        "",
        `from app.${modulo}.${modulo}_model import ${classeModelo}`,
        "",
        "",
        `class ${classeModelo}Repository:`,
        [
            "def __init__(self, db: Session):",
            ["self.db = db"],
            ...comentarios,
            ...metodos
        ]
    ]);
    return `${codigo}\n`;
}

export function gerarRepositorios(contrato) {
    const personagens = Array.isArray(contrato.personagens) ? contrato.personagens : [];
    const indiceTabelas = criarIndiceTabelas(personagens);
    return Object.fromEntries(personagens.map((personagem) => {
        const modulo = nomeModulo(personagem);
        return [`app/${modulo}/${modulo}_repository.py`, gerarRepositorio(personagem, indiceTabelas)];
    }));
}