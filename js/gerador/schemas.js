import { dtosDoPersonagem, montarCodigo, nomeClasse, nomeModulo, TIPOS_COLUNA } from "./convencoes.js";

function colunasDoPersonagem(personagem) {
    const tabela = personagem.tabela || {};
    const colunas = Array.isArray(tabela.colunas) ? [...tabela.colunas] : [];
    const nomes = new Set(colunas.map((coluna) => coluna.nome));
    if (!nomes.has("id")) colunas.unshift({ nome: "id", tipo: "inteiro", obrigatorio: true });
    if (tabela.datas_automaticas) {
        if (!nomes.has("criado_em")) colunas.push({ nome: "criado_em", tipo: "data_hora", obrigatorio: true });
        if (!nomes.has("atualizado_em")) colunas.push({ nome: "atualizado_em", tipo: "data_hora", obrigatorio: true });
    }
    if (tabela.exclusao_logica && !nomes.has("ativo")) {
        colunas.push({ nome: "ativo", tipo: "booleano", obrigatorio: true });
    }
    // Com exclusão lógica, "ativo" é sempre booleano, como no model.
    return colunas.map((coluna) => (
        tabela.exclusao_logica && coluna.nome === "ativo" ? { ...coluna, tipo: "booleano" } : coluna
    ));
}

function gerarClasse(dto, porNome, incluirConfig, imports) {
    const campos = dto.campos
        .map((nome) => porNome.get(nome))
        .filter(Boolean)
        .map((coluna) => {
            const convencao = TIPOS_COLUNA[coluna.tipo] || TIPOS_COLUNA.inteiro;
            if (convencao.python === "Decimal") imports.add("from decimal import Decimal");
            if (convencao.python === "date") imports.add("from datetime import date");
            if (convencao.python === "datetime") imports.add("from datetime import datetime");
            const opcional = coluna.obrigatorio ? "" : " | None = None";
            return `${coluna.nome}: ${convencao.python}${opcional}`;
        });

    return [
        `class ${dto.nome}(BaseModel):`,
        [
            incluirConfig && "model_config = ConfigDict(from_attributes=True)",
            incluirConfig && campos.length > 0 && "",
            ...campos,
            !incluirConfig && campos.length === 0 && "pass"
        ]
    ];
}

function gerarSchema(personagem) {
    const porNome = new Map(colunasDoPersonagem(personagem).map((coluna) => [coluna.nome, coluna]));
    const entradas = dtosDoPersonagem(personagem, "entrada").classes;
    const saidas = dtosDoPersonagem(personagem, "saida").classes;
    if (entradas.length + saidas.length === 0) return "# Este personagem não possui DTOs configurados.\n";

    const imports = new Set();
    const classes = [
        ...entradas.map((dto) => gerarClasse(dto, porNome, false, imports)),
        ...saidas.map((dto) => gerarClasse(dto, porNome, true, imports))
    ];
    const classe = nomeClasse(personagem);
    const usaLista = saidas.length > 0
        && (Array.isArray(personagem.rotas) ? personagem.rotas : [])
            .some((rota) => rota && rota.saida && rota.saida.lista === true);

    const codigo = montarCodigo([
        ...[...imports].sort(),
        imports.size > 0 && "",
        saidas.length > 0 ? "from pydantic import BaseModel, ConfigDict" : "from pydantic import BaseModel",
        ...classes.flatMap((linhas) => ["", "", ...linhas]),
        ...(usaLista ? ["", "", `${classe}SaidaLista = list[${classe}Saida]`] : [])
    ]);
    return `${codigo}\n`;
}

export function gerarSchemas(contrato) {
    const personagens = Array.isArray(contrato.personagens) ? contrato.personagens : [];
    return Object.fromEntries(personagens.map((personagem) => {
        const modulo = nomeModulo(personagem);
        return [`app/${modulo}/${modulo}_schema.py`, gerarSchema(personagem)];
    }));
}