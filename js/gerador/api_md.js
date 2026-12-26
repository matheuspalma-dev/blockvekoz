const TIPOS_JSON = Object.freeze({
    texto: { formato: "string", exemplo: "exemplo" },
    inteiro: { formato: "integer", exemplo: 1 },
    decimal: { formato: "number", exemplo: 10.5 },
    booleano: { formato: "boolean", exemplo: true },
    data: { formato: "string (ISO 8601: YYYY-MM-DD)", exemplo: "2026-01-15" },
    data_hora: { formato: "string (ISO 8601: YYYY-MM-DDTHH:mm:ss)", exemplo: "2026-01-15T10:30:00" }
});

const DESCRICOES_ACAO = Object.freeze({
    listar: (nome, plural) => `Lista todos os ${plural}`,
    buscar_por_id: (nome, plural, parametro) => `Busca um ${nome} pelo ${parametro || "id"}`,
    criar: (nome) => `Registra um ${nome}`,
    atualizar: (nome) => `Atualiza um ${nome}`,
    excluir: (nome) => `Remove um ${nome}`
});

function texto(valor, padrao = "") {
    const resultado = String(valor || "").trim();
    return resultado || padrao;
}

function escaparTabela(valor) {
    return String(valor ?? "—").replace(/\|/g, "\\|").replace(/\n/g, "<br>");
}

function codigoJson(valor) {
    return `\`${escaparTabela(JSON.stringify(valor))}\``;
}

function tipoJson(tipo) {
    return (TIPOS_JSON[tipo] || TIPOS_JSON.inteiro).formato;
}

function colunasDoPersonagem(personagem) {
    const tabela = personagem && personagem.tabela ? personagem.tabela : {};
    const colunas = Array.isArray(tabela.colunas) ? tabela.colunas.map((coluna) => ({ ...coluna })) : [];
    const nomes = new Set(colunas.map((coluna) => coluna.nome));

    if (!nomes.has("id")) colunas.unshift({ nome: "id", tipo: "inteiro", obrigatorio: true, unico: true, chave_primaria: true });
    if (tabela.datas_automaticas && !nomes.has("criado_em")) {
        colunas.push({ nome: "criado_em", tipo: "data_hora", obrigatorio: true, automatica: true });
    }
    if (tabela.datas_automaticas && !nomes.has("atualizado_em")) {
        colunas.push({ nome: "atualizado_em", tipo: "data_hora", obrigatorio: true, automatica: true });
    }
    if (tabela.exclusao_logica && !nomes.has("ativo")) {
        colunas.push({ nome: "ativo", tipo: "booleano", obrigatorio: true, valor_padrao: true, automatica: true });
    }
    return colunas;
}

function exemploTexto(coluna) {
    const limite = Number.isInteger(coluna.tamanho_maximo) && coluna.tamanho_maximo > 0
        ? coluna.tamanho_maximo
        : null;
    const sugestao = `${texto(coluna.nome, "texto")}_exemplo`;
    return limite ? sugestao.slice(0, limite) || "x" : sugestao;
}

function exemploDaColuna(coluna) {
    if (coluna && coluna.valor_padrao !== null && coluna.valor_padrao !== undefined) {
        if (coluna.tipo === "decimal") {
            const decimal = Number(coluna.valor_padrao);
            if (Number.isFinite(decimal)) return decimal;
        }
        return coluna.valor_padrao;
    }
    if (coluna && coluna.tipo === "texto") return exemploTexto(coluna);
    return (TIPOS_JSON[coluna && coluna.tipo] || TIPOS_JSON.inteiro).exemplo;
}

function caminhoFinal(personagem, rota) {
    const prefixo = String((personagem && personagem.prefixo) || "").trim();
    const caminho = String((rota && rota.caminho) || "").trim();

    if (!prefixo) return caminho ? (caminho.startsWith("/") ? caminho : `/${caminho}`) : "/";
    if (!caminho) return prefixo;
    return `${prefixo.replace(/\/$/, "")}/${caminho.replace(/^\//, "")}`;
}

function camposDoDto(rota, propriedade, colunas) {
    const dto = rota && rota[propriedade];
    if (!dto || !Array.isArray(dto.campos)) return [];
    const porNome = new Map(colunas.map((coluna) => [coluna.nome, coluna]));
    // Parâmetros da URL não fazem parte do corpo da requisição.
    const daUrl = new Set(propriedade === "entrada" && Array.isArray(rota.parametros)
        ? rota.parametros.map((parametro) => parametro && parametro.nome)
        : []);
    return dto.campos.filter((nome) => !daUrl.has(nome)).map((nome) => porNome.get(nome)).filter(Boolean);
}

function tabelaCampos(campos, incluirUnico = false) {
    if (campos.length === 0) return "Sem campos.";
    const cabecalho = incluirUnico
        ? "| Nome | Tipo JSON | Obrigatório | Único | Valor padrão | Tamanho máximo |\n| --- | --- | --- | --- | --- | --- |"
        : "| Nome | Tipo JSON | Obrigatório | Exemplo |\n| --- | --- | --- | --- |";
    const linhas = campos.map((coluna) => {
        const nome = ["criado_em", "atualizado_em", "ativo"].includes(coluna.nome) && coluna.automatica
            ? `${coluna.nome} (gerado pelo servidor)`
            : coluna.nome;
        if (incluirUnico) {
            const padrao = coluna.valor_padrao === null || coluna.valor_padrao === undefined
                ? "—"
                : codigoJson(coluna.valor_padrao);
            const tamanho = coluna.tipo === "texto" && Number.isInteger(coluna.tamanho_maximo)
                ? coluna.tamanho_maximo
                : "—";
            return `| ${escaparTabela(nome)} | ${escaparTabela(tipoJson(coluna.tipo))} | ${coluna.obrigatorio ? "Sim" : "Não"} | ${coluna.unico ? "Sim" : "Não"} | ${padrao} | ${tamanho} |`;
        }
        return `| ${escaparTabela(coluna.nome)} | ${escaparTabela(tipoJson(coluna.tipo))} | ${coluna.obrigatorio ? "Sim" : "Não"} | ${codigoJson(exemploDaColuna(coluna))} |`;
    });
    return `${cabecalho}\n${linhas.join("\n")}`;
}

function exemploObjeto(campos) {
    return Object.fromEntries(campos.map((coluna) => [coluna.nome, exemploDaColuna(coluna)]));
}

function formatoJson(valor) {
    return `\`\`\`json\n${JSON.stringify(valor, null, 2)}\n\`\`\``;
}

function descricaoDaRota(personagem, rota) {
    const nome = texto(personagem.nome, "recurso");
    const plural = `${nome}s`;
    const acao = rota && rota.funcao && rota.funcao.consulta ? rota.funcao.consulta.acao : "";
    const parametro = Array.isArray(rota.parametros) && rota.parametros[0] ? rota.parametros[0].nome : "id";
    return (DESCRICOES_ACAO[acao] || (() => `Executa uma operação em ${nome}`))(nome, plural, parametro) + ".";
}

function relacionamentos(personagem) {
    const tabela = personagem.tabela || {};
    const dados = tabela.relacionamentos;
    const lista = dados && dados.ativo && Array.isArray(dados.lista) ? dados.lista : [];
    const nome = texto(personagem.nome, tabela.nome || "recurso");
    if (lista.length === 0) return "Nenhum relacionamento configurado.";
    return lista.map((relacao) => {
        const alvo = texto(relacao.tabela_alvo, "recurso");
        if (relacao.tipo === "muitos_para_muitos") return `- ${nome} tem muitos ${alvo}s (tabela de ligação).`;
        if (relacao.tipo === "um_para_um") return `- ${nome} pertence a ${alvo} pelo campo ${relacao.coluna_local} (relação um para um).`;
        return `- ${nome} pertence a ${alvo} pelo campo ${relacao.coluna_local}.`;
    }).join("\n");
}

function tabelaParametros(rota) {
    const parametros = Array.isArray(rota.parametros) ? rota.parametros.filter((parametro) => parametro && parametro.nome) : [];
    if (parametros.length === 0) return "Sem parâmetros de URL.";
    const linhas = parametros.map((parametro) => {
        const exemplo = (TIPOS_JSON[parametro.tipo] || TIPOS_JSON.inteiro).exemplo;
        return `| ${escaparTabela(parametro.nome)} | ${escaparTabela(tipoJson(parametro.tipo))} | ${codigoJson(exemplo)} |`;
    });
    return `| Nome | Tipo JSON | Exemplo |\n| --- | --- | --- |\n${linhas.join("\n")}`;
}

function tabelaErros(rota) {
    const erros = Array.isArray(rota.erros) ? rota.erros : [];
    if (erros.length === 0) return "Nenhum erro configurado no contrato.";
    const quando = {
        404: "O recurso solicitado não foi encontrado.",
        409: "Há conflito com um campo único.",
        422: "Os dados enviados são inválidos.",
        500: "Ocorre um erro interno no servidor."
    };
    const linhas = erros.map((erro) => `| ${erro.codigo} | ${quando[erro.codigo] || "Ocorre o erro configurado."} | ${escaparTabela(erro.mensagem)} |`);
    return `| Código | Quando acontece | Mensagem |\n| --- | --- | --- |\n${linhas.join("\n")}`;
}

function urlComExemplos(personagem, rota) {
    const parametros = Array.isArray(rota.parametros) ? rota.parametros : [];
    return parametros.reduce((url, parametro) => {
        const exemplo = (TIPOS_JSON[parametro.tipo] || TIPOS_JSON.inteiro).exemplo;
        return url.replace(`{${parametro.nome}}`, String(exemplo));
    }, caminhoFinal(personagem, rota));
}

function exemploRequisicao(personagem, rota, camposEntrada) {
    const metodo = texto(rota.metodo, "GET").toUpperCase();
    const linhas = [`${metodo} ${urlComExemplos(personagem, rota)}`];
    if (camposEntrada.length > 0) {
        linhas.push("Content-Type: application/json", "", JSON.stringify(exemploObjeto(camposEntrada), null, 2));
    }
    return `\`\`\`http\n${linhas.join("\n")}\n\`\`\``;
}

function exemploResposta(rota, camposSaida) {
    const codigo = Number(rota.codigo_sucesso) || 200;
    if (codigo === 204) return "Sem conteúdo.";
    const objeto = exemploObjeto(camposSaida);
    const corpo = rota.saida && rota.saida.lista ? [objeto, objeto] : objeto;
    return `\`\`\`http\nHTTP/1.1 ${codigo}\nContent-Type: application/json\n\n${JSON.stringify(corpo, null, 2)}\n\`\`\``;
}

function secaoRota(personagem, rota, colunas) {
    const caminho = caminhoFinal(personagem, rota);
    const camposEntrada = camposDoDto(rota, "entrada", colunas);
    const camposSaida = camposDoDto(rota, "saida", colunas);
    const codigo = Number(rota.codigo_sucesso) || 200;
    const respostaCampos = codigo === 204
        ? "Sem conteúdo."
        : `${rota.saida && rota.saida.lista ? "Lista de:\n\n" : ""}${tabelaCampos(camposSaida)}`;
    const corpo = camposEntrada.length > 0 ? tabelaCampos(camposEntrada) : "Sem corpo.";

    return `### ${texto(rota.metodo, "GET").toUpperCase()} ${caminho}

${descricaoDaRota(personagem, rota)}

#### Parâmetros de URL

${tabelaParametros(rota)}

#### Corpo da requisição

${corpo}

#### Resposta de sucesso

Código HTTP: \`${codigo}\`.

${respostaCampos}

Exemplo de JSON:

${codigo === 204 ? "Sem conteúdo." : formatoJson(rota.saida && rota.saida.lista ? [exemploObjeto(camposSaida), exemploObjeto(camposSaida)] : exemploObjeto(camposSaida))}

#### Erros possíveis

${tabelaErros(rota)}

#### Exemplo completo

Requisição:

${exemploRequisicao(personagem, rota, camposEntrada)}

Resposta:

${exemploResposta(rota, camposSaida)}`;
}

function rotasValidas(personagem) {
    return (Array.isArray(personagem.rotas) ? personagem.rotas : [])
        .filter((rota) => rota && rota.funcao && rota.funcao.nome && rota.funcao.consulta);
}

function versaoApi(contrato, projeto) {
    return contrato.versao_api || projeto.versao_api || projeto.versao || "";
}

export function gerarApiMd(contrato) {
    const projeto = contrato && contrato.projeto ? contrato.projeto : {};
    const personagens = Array.isArray(contrato && contrato.personagens) ? contrato.personagens : [];
    const versao = versaoApi(contrato || {}, projeto);
    const resumoRotas = personagens.flatMap((personagem) => rotasValidas(personagem)
        .map((rota) => `- ${texto(rota.metodo, "GET").toUpperCase()} \`${caminhoFinal(personagem, rota)}\` — ${descricaoDaRota(personagem, rota)}`));
    const secoes = personagens.map((personagem) => {
        const colunas = colunasDoPersonagem(personagem);
        const rotas = rotasValidas(personagem).map((rota) => secaoRota(personagem, rota, colunas)).join("\n\n");
        return `## ${texto(personagem.nome, "Personagem")}

### Campos da entidade

${tabelaCampos(colunas, true)}

### Relacionamentos

${relacionamentos(personagem)}

${rotas || "Nenhuma rota configurada."}`;
    }).join("\n\n");

    return `# API ${texto(projeto.nome, "API")}

## Visão geral

- Projeto: ${texto(projeto.nome, "API")}.${versao ? `\n- Versão da API: ${versao}.` : ""}
- URL base local: \`http://127.0.0.1:8000\`. Os caminhos abaixo já incluem o prefixo.
- Todas as respostas são JSON, exceto respostas com código HTTP \`204\`, que não possuem conteúdo.

## Rotas

${resumoRotas.length > 0 ? resumoRotas.join("\n") : "Nenhuma rota configurada."}

## Tipos de dados

| Tipo do contrato | Formato JSON | Exemplo |
| --- | --- | --- |
| texto | string | \`"texto_exemplo"\` |
| inteiro | integer | \`1\` |
| decimal | number | \`10.5\` |
| booleano | boolean | \`true\` |
| data | string (ISO 8601: YYYY-MM-DD) | \`"2026-01-15"\` |
| data_hora | string (ISO 8601: YYYY-MM-DDTHH:mm:ss) | \`"2026-01-15T10:30:00"\` |

## Convenções

| Código HTTP | Significado |
| --- | --- |
| 200 | Solicitação concluída com sucesso. |
| 201 | Recurso criado com sucesso. |
| 204 | Solicitação concluída sem conteúdo na resposta. |
| 404 | Recurso não encontrado. |
| 409 | Conflito com um campo único. |
| 422 | Dados ou parâmetros inválidos. |
| 500 | Erro interno do servidor. |

Os erros tratados pela API usam o corpo abaixo. A mensagem é a configurada para cada rota no contrato.

\`\`\`json
{
  "detail": "mensagem do erro"
}
\`\`\`

${secoes}
`;
}