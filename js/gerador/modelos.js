import { montarCodigo, nomeClasse, nomeModulo, TIPOS_COLUNA } from "./convencoes.js";

function copiarColuna(coluna) {
    return { ...coluna };
}

function obterTabela(personagem) {
    return personagem && personagem.tabela ? personagem.tabela : {};
}

function criarIndiceTabelas(personagens) {
    const indice = new Map();
    personagens.forEach((personagem) => {
        const tabela = obterTabela(personagem);
        const nomeTabela = tabela.nome || personagem.nome;
        indice.set(nomeTabela, personagem);
        indice.set(personagem.nome, personagem);
    });
    return indice;
}

function colunasDoPersonagem(personagem, indiceTabelas) {
    const tabela = obterTabela(personagem);
    const colunas = (Array.isArray(tabela.colunas) ? tabela.colunas : []).map(copiarColuna);
    const nomes = new Set(colunas.map((coluna) => coluna.nome));

    function adicionarSeAusente(coluna) {
        if (!nomes.has(coluna.nome)) {
            colunas.push(coluna);
            nomes.add(coluna.nome);
        }
    }

    if (tabela.datas_automaticas) {
        adicionarSeAusente({ nome: "criado_em", tipo: "data_hora", obrigatorio: true, automatica: true });
        adicionarSeAusente({ nome: "atualizado_em", tipo: "data_hora", obrigatorio: true, automatica: true });
    }
    if (tabela.exclusao_logica) {
        adicionarSeAusente({ nome: "ativo", tipo: "booleano", obrigatorio: true, valor_padrao: true, automatica: true });
    }

    const chavesEstrangeiras = new Map();
    const relacionamentos = tabela.relacionamentos;
    const lista = relacionamentos && relacionamentos.ativo && Array.isArray(relacionamentos.lista)
        ? relacionamentos.lista
        : [];
    lista.forEach((relacao) => {
        if (relacao.tipo === "muitos_para_muitos") return;

        const alvo = indiceTabelas.get(relacao.tabela_alvo);
        const tabelaAlvo = obterTabela(alvo);
        const nomeTabelaAlvo = tabelaAlvo.nome || relacao.tabela_alvo;
        const colunaAlvo = (Array.isArray(tabelaAlvo.colunas) ? tabelaAlvo.colunas : [])
            .find((coluna) => coluna.nome === relacao.coluna_alvo)
            || { nome: relacao.coluna_alvo, tipo: "inteiro", tamanho_maximo: null };

        chavesEstrangeiras.set(relacao.coluna_local, {
            tabela: nomeTabelaAlvo,
            coluna: relacao.coluna_alvo,
            unico: relacao.tipo === "um_para_um"
        });
        adicionarSeAusente({
            nome: relacao.coluna_local,
            tipo: colunaAlvo.tipo,
            tamanho_maximo: colunaAlvo.tamanho_maximo,
            obrigatorio: false,
            unico: relacao.tipo === "um_para_um",
            automatica: true
        });
    });

    return { colunas, chavesEstrangeiras };
}

function valorPadraoPython(coluna) {
    const valor = coluna.valor_padrao;
    if (valor === null || valor === undefined) return null;
    if (coluna.tipo === "booleano") return String(valor).toLowerCase() === "true" ? "True" : "False";
    if (coluna.tipo === "decimal") return `Decimal(${JSON.stringify(String(valor))})`;
    if (coluna.tipo === "data") return `date.fromisoformat(${JSON.stringify(String(valor))})`;
    if (coluna.tipo === "data_hora") return `datetime.fromisoformat(${JSON.stringify(String(valor))})`;
    return JSON.stringify(valor);
}

// O MySQL exige tamanho no VARCHAR e, sem precisão, Numeric perde as casas decimais.
function tipoSqlalchemy(coluna, tipo, mysql) {
    if (tipo === "texto" && Number.isInteger(coluna.tamanho_maximo)) return `String(${coluna.tamanho_maximo})`;
    if (mysql && tipo === "texto") return "String(255)";
    if (mysql && tipo === "decimal") return "Numeric(18, 4)";
    return (TIPOS_COLUNA[tipo] || TIPOS_COLUNA.inteiro).sqlalchemy;
}

function gerarLinhaColuna(coluna, tabela, chavesEstrangeiras, mysql) {
    const nome = coluna.nome;
    const tipo = tabela.exclusao_logica && nome === "ativo" ? "booleano" : coluna.tipo;
    const convencao = TIPOS_COLUNA[tipo] || TIPOS_COLUNA.inteiro;
    const tamanho = tipoSqlalchemy(coluna, tipo, mysql);
    const fk = chavesEstrangeiras.get(nome);
    const argumentos = [tamanho];

    if (fk) argumentos.push(`ForeignKey(${JSON.stringify(`${fk.tabela}.${fk.coluna}`)})`);
    if (coluna.chave_primaria || nome === "id") argumentos.push("primary_key=True");
    if (nome !== "id") argumentos.push(`nullable=${coluna.obrigatorio ? "False" : "True"}`);
    if (coluna.unico || (fk && fk.unico)) argumentos.push("unique=True");

    if (tabela.datas_automaticas && nome === "criado_em") {
        argumentos.push("server_default=func.now()");
    } else if (tabela.datas_automaticas && nome === "atualizado_em") {
        argumentos.push("server_default=func.now()", "onupdate=func.now()");
    } else if (tabela.exclusao_logica && nome === "ativo") {
        argumentos.push("default=True");
    } else {
        const valorPadrao = valorPadraoPython(coluna);
        if (valorPadrao !== null) argumentos.push(`default=${valorPadrao}`);
    }

    const anulavel = nome === "id" || coluna.obrigatorio ? "" : " | None";
    return `${nome}: Mapped[${convencao.python}${anulavel}] = mapped_column(${argumentos.join(", ")})`;
}

function importsModelo(colunas, tabela, chavesEstrangeiras) {
    const tiposSql = new Set();
    const tiposPython = new Set();
    colunas.forEach((coluna) => {
        const tipo = tabela.exclusao_logica && coluna.nome === "ativo" ? "booleano" : coluna.tipo;
        const convencao = TIPOS_COLUNA[tipo] || TIPOS_COLUNA.inteiro;
        tiposSql.add(tipo === "texto" && Number.isInteger(coluna.tamanho_maximo) ? "String" : convencao.sqlalchemy);
        if (convencao.python === "Decimal") tiposPython.add("from decimal import Decimal");
        if (convencao.python === "date") tiposPython.add("from datetime import date");
        if (convencao.python === "datetime") tiposPython.add("from datetime import datetime");
    });

    const extras = [];
    if (chavesEstrangeiras.size > 0) extras.push("ForeignKey");
    if (tabela.datas_automaticas) extras.push("func");
    return [
        ...[...tiposPython].sort(),
        `from sqlalchemy import ${[...tiposSql, ...extras].sort().join(", ")}`,
        "from sqlalchemy.orm import Mapped, mapped_column",
        "",
        "from app.core.database import Base"
    ];
}

function gerarModelo(personagem, indiceTabelas, mysql) {
    const tabela = obterTabela(personagem);
    const nomeTabela = tabela.nome || nomeModulo(personagem);
    const { colunas, chavesEstrangeiras } = colunasDoPersonagem(personagem, indiceTabelas);
    const colunasSemId = colunas.filter((coluna) => coluna.nome !== "id");
    const id = { nome: "id", tipo: "inteiro", chave_primaria: true, obrigatorio: true };
    const todasColunas = [id, ...colunasSemId];

    const codigo = montarCodigo([
        ...importsModelo(todasColunas, tabela, chavesEstrangeiras),
        "",
        "",
        `class ${nomeClasse(personagem)}(Base):`,
        [
            `__tablename__ = ${JSON.stringify(nomeTabela)}`,
            "",
            ...todasColunas.map((coluna) => gerarLinhaColuna(coluna, tabela, chavesEstrangeiras, mysql))
        ]
    ]);
    return `${codigo}\n`;
}

function gerarTabelaLigacao(nomeTabela, tabelaA, tabelaB) {
    const campos = tabelaA === tabelaB
        ? ["origem_id", "destino_id"]
        : [`${tabelaA}_id`, `${tabelaB}_id`];
    const codigo = montarCodigo([
        "from sqlalchemy import Column, ForeignKey, Table",
        "",
        "from app.core.database import Base",
        "",
        "",
        `${nomeTabela} = Table(`,
        [
            `${JSON.stringify(nomeTabela)},`,
            "Base.metadata,",
            `Column(${JSON.stringify(campos[0])}, ForeignKey(${JSON.stringify(`${tabelaA}.id`)}), primary_key=True),`,
            `Column(${JSON.stringify(campos[1])}, ForeignKey(${JSON.stringify(`${tabelaB}.id`)}), primary_key=True),`
        ],
        ")"
    ]);
    return `${codigo}\n`;
}

export function gerarModelos(contrato) {
    const personagens = Array.isArray(contrato.personagens) ? contrato.personagens : [];
    const indiceTabelas = criarIndiceTabelas(personagens);
    const arquivos = {};
    const associacoesGeradas = new Set();
    const mysql = Boolean(contrato.projeto && contrato.projeto.banco && contrato.projeto.banco.tipo === "mysql");

    personagens.forEach((personagem) => {
        const modulo = nomeModulo(personagem);
        arquivos[`app/${modulo}/${modulo}_model.py`] = gerarModelo(personagem, indiceTabelas, mysql);

        const tabela = obterTabela(personagem);
        const tabelaOrigem = tabela.nome || personagem.nome;
        const relacionamentos = tabela.relacionamentos;
        const lista = relacionamentos && relacionamentos.ativo && Array.isArray(relacionamentos.lista)
            ? relacionamentos.lista
            : [];
        lista.filter((relacao) => relacao.tipo === "muitos_para_muitos").forEach((relacao) => {
            const alvo = indiceTabelas.get(relacao.tabela_alvo);
            const tabelaAlvo = obterTabela(alvo);
            const tabelaDestino = tabelaAlvo.nome || relacao.tabela_alvo;
            const [tabelaA, tabelaB] = [tabelaOrigem, tabelaDestino].sort();
            const nomeTabela = `${nomeModulo(tabelaA)}_${nomeModulo(tabelaB)}`;
            if (associacoesGeradas.has(nomeTabela)) return;
            associacoesGeradas.add(nomeTabela);
            arquivos[`app/${modulo}/${nomeTabela}_association.py`] = gerarTabelaLigacao(nomeTabela, tabelaA, tabelaB);
        });
    });

    return arquivos;
}