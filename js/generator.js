/*
 * Converte os workspaces Blockly para o contrato JSON do backend.
 * Também reúne os erros que impedem o envio do projeto.
 */
(function () {
    "use strict";

    const TIPOS_BANCO = {
        db_postgres: "postgres",
        db_mysql: "mysql"
    };

    const DRIVERS_BANCO = {
        postgres: "psycopg",
        mysql: "pymysql"
    };

    const PACOTES_PERMITIDOS = [
        "fastapi",
        "uvicorn",
        "sqlalchemy",
        "pydantic",
        "python-dotenv"
    ];

    const TIPOS_COLUNA = ["texto", "inteiro", "decimal", "booleano", "data", "data_hora"];
    const TIPOS_RELACIONAMENTO = ["um_para_um", "um_para_muitos", "muitos_para_muitos"];
    const METODOS_HTTP = ["GET", "POST", "PUT", "DELETE"];
    const ACOES_CONSULTA = ["listar", "buscar_por_id", "criar", "atualizar", "excluir"];
    const REGEX_FUNCAO = /^[a-z][a-z0-9_]*$/;
    const AVISO_FUNCAO = "use letras minúsculas e underline, ex.: adicionar_harry";

    function valorCampo(bloco, nome) {
        if (!bloco) return "";
        const valor = bloco.getFieldValue(nome);
        return valor === null || valor === undefined ? "" : String(valor).trim();
    }

    function todosOsBlocos(workspace, tipo) {
        if (!workspace) return [];
        return workspace.getAllBlocks(false).filter((bloco) => bloco.type === tipo);
    }

    function percorrerPilha(blocoInicial) {
        const blocos = [];
        let atual = blocoInicial;
        while (atual) {
            blocos.push(atual);
            atual = atual.getNextBlock();
        }
        return blocos;
    }

    function marcarCampo(bloco, nomeCampo, nivel = "error") {
        if (!bloco) return;
        const campo = bloco.getField(nomeCampo);
        if (campo && typeof campo.getSvgRoot === "function") {
            const raizCampo = campo.getSvgRoot();
            if (raizCampo && raizCampo.classList) {
                raizCampo.classList.toggle("invalid-field", nivel === "error");
                raizCampo.classList.toggle("invalid-field-warning", nivel === "warning");
            }
        }

        const raizBloco = bloco.getSvgRoot && bloco.getSvgRoot();
        if (raizBloco && raizBloco.classList) {
            raizBloco.classList.toggle("block-invalid", nivel === "error");
            raizBloco.classList.toggle("block-warning", nivel === "warning");
        }

        if (nomeCampo === "NOME_FUNCAO" && typeof bloco.setWarningText === "function") {
            bloco.setWarningText(nivel === "warning" ? AVISO_FUNCAO : null, "validation");
        }
    }

    function limparMarcacoes(workspace) {
        if (!workspace) return;
        workspace.getAllBlocks(false).forEach((bloco) => {
            const raiz = bloco.getSvgRoot && bloco.getSvgRoot();
            if (raiz && raiz.classList) {
                raiz.classList.remove("block-invalid", "block-warning");
            }
            if (typeof bloco.setWarningText === "function") {
                bloco.setWarningText(null, "validation");
            }

            (bloco.inputList || []).forEach((entrada) => {
                (entrada.fieldRow || []).forEach((campo) => {
                    if (campo && typeof campo.getSvgRoot === "function") {
                        const elemento = campo.getSvgRoot();
                        if (elemento && elemento.classList) {
                            elemento.classList.remove("invalid-field", "invalid-field-warning");
                        }
                    }
                });
            });
        });
    }

    function adicionarErro(erros, mensagem, bloco = null, campo = null, nivel = "error") {
        const blocoId = bloco && bloco.id ? bloco.id : null;
        const registro = { mensagem, bloco, blocoId, campo, nivel };
        // Avisos são exibidos na interface, mas não impedem a geração do projeto.
        if (nivel === "warning") {
            if (!Array.isArray(erros.avisos)) erros.avisos = [];
            erros.avisos.push(registro);
        } else {
            erros.push(registro);
        }
        if (bloco && campo) {
            marcarCampo(bloco, campo, nivel);
        } else if (bloco) {
            const raiz = bloco.getSvgRoot && bloco.getSvgRoot();
            if (raiz && raiz.classList) {
                raiz.classList.toggle("block-invalid", nivel === "error");
                raiz.classList.toggle("block-warning", nivel === "warning");
            }
        }
    }

    function validarTexto(erros, bloco, campo, descricao, regra, opcoes = {}) {
        const valor = valorCampo(bloco, campo);
        if (!valor || (regra && !regra.test(valor))) {
            const nivel = opcoes.nivel || "error";
            const mensagem = opcoes.mensagem || `${descricao}: o campo "${campo.toLowerCase()}" está vazio ou inválido.`;
            adicionarErro(erros, mensagem, bloco, campo, nivel);
            return false;
        }
        return true;
    }

    // ---------------------------------------------------------------------
    // Tabela e colunas
    // ---------------------------------------------------------------------

    function validarValorPadrao(tipo, bloco, erros, descricao) {
        if (tipo === "booleano") {
            if (!bloco.padraoBooleanoDefinido) return null;
            return valorCampo(bloco, "VALOR_PADRAO_BOOL") === "TRUE";
        }
        const bruto = valorCampo(bloco, "VALOR_PADRAO");
        if (!bruto) return null;

        if (tipo === "inteiro") {
            if (!/^-?\d+$/.test(bruto) || !Number.isSafeInteger(Number(bruto))) {
                adicionarErro(erros, `${descricao}: valor padrão "${bruto}" é incompatível com o tipo inteiro.`, bloco, "VALOR_PADRAO");
                return null;
            }
            return Number(bruto);
        }
        if (tipo === "decimal") {
            if (!/^-?\d+(\.\d+)?$/.test(bruto) || !Number.isFinite(Number(bruto))) {
                adicionarErro(erros, `${descricao}: valor padrão "${bruto}" é incompatível com o tipo decimal.`, bloco, "VALOR_PADRAO");
                return null;
            }
            return Number(bruto);
        }
        if (tipo === "data") {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(bruto)) {
                adicionarErro(erros, `${descricao}: valor padrão "${bruto}" é incompatível com o tipo data (use AAAA-MM-DD).`, bloco, "VALOR_PADRAO");
                return null;
            }
            const parsed = new Date(`${bruto}T00:00:00Z`);
            if (Number.isNaN(parsed.getTime()) || !parsed.toISOString().startsWith(bruto)) {
                adicionarErro(erros, `${descricao}: data padrão "${bruto}" inválida.`, bloco, "VALOR_PADRAO");
                return null;
            }
            return bruto;
        }
        if (tipo === "data_hora") {
            if (!/^\d{4}-\d{2}-\d{2}([T ]\d{2}:\d{2}(:\d{2})?)?$/.test(bruto)) {
                adicionarErro(erros, `${descricao}: valor padrão "${bruto}" é incompatível com o tipo data e hora.`, bloco, "VALOR_PADRAO");
                return null;
            }
            return bruto;
        }
        return bruto;
    }

    function validarTamanhoMaximo(tipo, bloco, erros, descricao) {
        const bruto = valorCampo(bloco, "TAMANHO_MAXIMO");
        if (!bruto) return null;
        if (tipo !== "texto") {
            adicionarErro(erros, `${descricao}: tamanho máximo só pode ser preenchido em colunas do tipo texto.`, bloco, "TAMANHO_MAXIMO");
            return null;
        }
        if (!/^[1-9]\d*$/.test(bruto)) {
            adicionarErro(erros, `${descricao}: tamanho máximo deve ser um inteiro maior que zero.`, bloco, "TAMANHO_MAXIMO");
            return null;
        }
        return Number(bruto);
    }

    function lerColunas(tabela, erros, nomePersonagem, datasAutomaticas, exclusaoLogica) {
        // A leitura percorre diretamente o encaixe COLUNAS do bloco Tabela.
        // primary_key_column representa o id/inteiro automático do editor.
        const primeiroBloco = tabela ? tabela.getInputTargetBlock("COLUNAS") : null;
        const blocosConectados = percorrerPilha(primeiroBloco);
        const todos = tabela
            ? todosOsBlocos(tabela.workspace, "entity_column")
                .concat(todosOsBlocos(tabela.workspace, "primary_key_column"))
                .concat(todosOsBlocos(tabela.workspace, "auto_column"))
            : [];
        const colunas = [];
        const nomesVistos = new Set();
        const chavesPrimarias = blocosConectados.filter((bloco) => bloco.type === "primary_key_column");

        if (todos.length !== blocosConectados.length) {
            adicionarErro(erros, `O personagem "${nomePersonagem}" possui bloco(s) Coluna fora do encaixe da Tabela.`);
        }

        if (chavesPrimarias.length !== 1 || blocosConectados[0] !== chavesPrimarias[0]) {
            adicionarErro(
                erros,
                `A Tabela do personagem "${nomePersonagem}" precisa possuir uma única chave primária id/inteiro no início das colunas.`,
                tabela
            );
        }

        blocosConectados.forEach((bloco) => {
            const ehChavePrimaria = bloco.type === "primary_key_column";
            const ehAuto = bloco.type === "auto_column";
            const nome = ehChavePrimaria
                ? "id"
                : ehAuto
                    ? String(bloco.nomeAuto || "")
                    : valorCampo(bloco, "NOME");
            const tipo = ehChavePrimaria
                ? "inteiro"
                : ehAuto
                    ? String(bloco.tipoAuto || "data_hora")
                    : valorCampo(bloco, "TIPO");
            const descricao = `Personagem "${nomePersonagem}", coluna`;

            if (ehChavePrimaria) {
                nomesVistos.add("id");
                colunas.push({
                    nome: "id",
                    tipo: "inteiro",
                    obrigatorio: true,
                    unico: true,
                    valor_padrao: null,
                    tamanho_maximo: null,
                    chave_primaria: true
                });
                return;
            }

            if (ehAuto) {
                if (nome) nomesVistos.add(nome);
                colunas.push({
                    nome,
                    tipo,
                    obrigatorio: true,
                    unico: false,
                    valor_padrao: bloco.padraoAuto !== undefined ? bloco.padraoAuto : null,
                    tamanho_maximo: null,
                    automatica: true
                });
                return;
            }

            const nomeValido = validarTexto(erros, bloco, "NOME", descricao, REGEX_FUNCAO);
            if (nome.toLowerCase() === "id") {
                adicionarErro(erros, `${descricao}: o campo id é criado automaticamente como chave primária; escolha outro nome.`, bloco, "NOME");
            } else if (nomeValido && nomesVistos.has(nome)) {
                adicionarErro(erros, `${descricao}: o nome "${nome}" está duplicado.`, bloco, "NOME");
            }
            if (nome) nomesVistos.add(nome);

            if (!TIPOS_COLUNA.includes(tipo)) {
                adicionarErro(erros, `${descricao}: selecione um tipo de dado válido.`, bloco, "TIPO");
            }

            if (datasAutomaticas && (nome === "criado_em" || nome === "atualizado_em")) {
                adicionarErro(erros, `${descricao}: já existe uma coluna ${nome}`, bloco, "NOME");
            }

            if (exclusaoLogica && nome === "ativo") {
                adicionarErro(
                    erros,
                    `${descricao}: a coluna "ativo" existente será usada como campo de exclusão lógica.`,
                    bloco,
                    null,
                    "warning"
                );
            }

            const valorPadrao = validarValorPadrao(tipo, bloco, erros, descricao);
            const tamanhoMaximo = validarTamanhoMaximo(tipo, bloco, erros, descricao);

            const colunaGerada = {
                nome,
                tipo,
                obrigatorio: valorCampo(bloco, "OBRIGATORIO") === "TRUE",
                unico: valorCampo(bloco, "UNICO") === "TRUE",
                valor_padrao: valorPadrao,
                tamanho_maximo: tamanhoMaximo
            };
            if (exclusaoLogica && nome === "ativo") {
                colunaGerada.exclusao_logica = true;
            }
            colunas.push(colunaGerada);
        });

        if (colunas.length === 0) {
            adicionarErro(erros, `A tabela do personagem "${nomePersonagem}" precisa ter pelo menos uma coluna.`, tabela);
        }

        return colunas;
    }

    function lerRelacionamentosTabela(tabelaConectada, erros, nomePersonagem) {
        if (!tabelaConectada || typeof tabelaConectada.obterRelacionamentos !== "function") {
            return { ativo: false, lista: [] };
        }
        const dados = tabelaConectada.obterRelacionamentos();
        if (!dados.ativo) {
            return { ativo: false, lista: [] };
        }

        const chavesVistas = new Set();
        const lista = (dados.lista || []).map((rel) => {
            const tipo = TIPOS_RELACIONAMENTO.includes(rel.tipo) ? rel.tipo : "um_para_muitos";
            const ehM2M = tipo === "muitos_para_muitos";
            const colunaLocal = ehM2M ? "id" : String(rel.coluna_local || "").trim();
            const tabelaAlvo = String(rel.tabela_alvo || "").trim();
            const colunaAlvo = ehM2M ? "id" : String(rel.coluna_alvo || "").trim();

            if (!TIPOS_RELACIONAMENTO.includes(rel.tipo)) {
                adicionarErro(erros, `Personagem "${nomePersonagem}": tipo de relacionamento inválido.`, tabelaConectada);
            }

            const chave = `${colunaLocal}|${tabelaAlvo}|${colunaAlvo}`;
            if (tabelaAlvo && colunaLocal && colunaAlvo) {
                if (chavesVistas.has(chave)) {
                    adicionarErro(
                        erros,
                        `Personagem "${nomePersonagem}": relacionamento duplicado (${colunaLocal} → ${tabelaAlvo}.${colunaAlvo}).`,
                        tabelaConectada
                    );
                }
                chavesVistas.add(chave);
            }

            return {
                coluna_local: colunaLocal,
                tabela_alvo: tabelaAlvo,
                coluna_alvo: colunaAlvo,
                tipo
            };
        });

        return { ativo: true, lista };
    }

    function lerTabela(workspace, personagem, raiz, erros) {
        const tabelas = todosOsBlocos(workspace, "entity_table");
        const tabelaConectada = raiz ? raiz.getInputTargetBlock("TABELA") : null;

        if (tabelas.length !== 1) {
            const mensagem = tabelas.length === 0
                ? `O personagem "${personagem.nome}" precisa ter exatamente um bloco Tabela.`
                : `O personagem "${personagem.nome}" tem ${tabelas.length} blocos Tabela; mantenha somente um.`;
            adicionarErro(erros, mensagem, tabelas[0] || null);
        }

        if (!tabelaConectada || tabelas.length !== 1 || tabelas[0] !== tabelaConectada) {
            adicionarErro(erros, `A Tabela do personagem "${personagem.nome}" deve estar conectada ao encaixe Tabela do bloco Personagem.`);
        }

        if (!tabelaConectada) return null;

        const nome = valorCampo(tabelaConectada, "NOME");
        validarTexto(erros, tabelaConectada, "NOME", `Personagem "${personagem.nome}", tabela`, REGEX_FUNCAO);
        const datasAutomaticas = valorCampo(tabelaConectada, "DATAS_AUTOMATICAS") === "TRUE";
        const exclusaoLogica = valorCampo(tabelaConectada, "EXCLUSAO_LOGICA") === "TRUE";
        const colunas = lerColunas(tabelaConectada, erros, personagem.nome, datasAutomaticas, exclusaoLogica);
        const relacionamentos = lerRelacionamentosTabela(tabelaConectada, erros, personagem.nome);

        return {
            nome,
            datas_automaticas: datasAutomaticas,
            exclusao_logica: exclusaoLogica,
            colunas,
            relacionamentos
        };
    }

    // ---------------------------------------------------------------------
    // DTOs, funções, consultas e rotas
    // ---------------------------------------------------------------------

    function lerDTO(rota, nomeEntrada, personagem, erros, contagem) {
        const bloco = rota.getInputTargetBlock(nomeEntrada);
        if (!bloco) return null;

        if (bloco.type === "no_entry_block" || bloco.type === "no_output_block") {
            contagem.blocosSemDadosConectados.push(bloco);
            const tipoEsperado = nomeEntrada === "ENTRADA" ? "no_entry_block" : "no_output_block";
            if (bloco.type !== tipoEsperado) {
                adicionarErro(
                    erros,
                    `Personagem "${personagem.nome}": use o bloco ${nomeEntrada === "ENTRADA" ? "Sem entrada" : "Sem saída"} neste encaixe.`,
                    bloco
                );
            }
            return null;
        }

        if (bloco.type !== "dto_block") {
            adicionarErro(
                erros,
                `Personagem "${personagem.nome}": o encaixe ${nomeEntrada === "ENTRADA" ? "Entrada" : "Saída"} aceita somente DTO ou o bloco de ausência correspondente.`,
                bloco
            );
            return null;
        }

        contagem.dtosConectados.push(bloco);
        const campos = typeof bloco.obterCamposSelecionados === "function"
            ? bloco.obterCamposSelecionados()
            : [];

        if (campos.length === 0) {
            adicionarErro(
                erros,
                `O DTO de ${nomeEntrada === "ENTRADA" ? "entrada" : "saída"} da rota "${valorCampo(rota, "CAMINHO") || "(sem caminho)"}" do personagem "${personagem.nome}" precisa ter pelo menos uma coluna marcada.`,
                bloco
            );
        }

        const resultado = { campos };
        if (nomeEntrada === "SAIDA") {
            resultado.lista = typeof bloco.obterRetornaLista === "function"
                ? Boolean(bloco.obterRetornaLista())
                : false;
        }
        return resultado;
    }

    function extrairParametrosCaminho(caminho) {
        const parametros = [];
        const vistos = new Set();
        const regex = /\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g;
        let match;
        while ((match = regex.exec(String(caminho || ""))) !== null) {
            const nome = match[1];
            if (!vistos.has(nome)) {
                vistos.add(nome);
                parametros.push(nome);
            }
        }
        return parametros;
    }

    function normalizarPrefixo(valor) {
        const limpo = String(valor || "")
            .replace(/\s+/g, "")
            .replace(/^\/+/, "")
            .replace(/\/+$/, "");
        return limpo ? `/${limpo}` : "/";
    }

    function lerPrefixo(workspace, raiz, erros) {
        const todosPrefixos = todosOsBlocos(workspace, "route_prefix");
        const prefixoConectado = raiz ? raiz.getInputTargetBlock("PREFIXO") : null;

        if (todosPrefixos.length > 1) {
            adicionarErro(erros, "Cada personagem aceita somente um bloco Prefixo.", todosPrefixos[1]);
        }
        if (todosPrefixos.length === 1 && todosPrefixos[0] !== prefixoConectado) {
            adicionarErro(erros, "Conecte o bloco Prefixo ao encaixe Prefixo do personagem.", todosPrefixos[0]);
        }

        if (!prefixoConectado || prefixoConectado.type !== "route_prefix") return null;
        return normalizarPrefixo(prefixoConectado.getFieldValue("PREFIXO"));
    }

    function montarUrlFinal(prefixo, caminho) {
        const cam = String(caminho || "").trim();
        if (prefixo === null || prefixo === undefined) {
            return cam.startsWith("/") ? cam : `/${cam}`;
        }
        const pref = prefixo === "/" ? "" : String(prefixo).replace(/\/+$/, "");
        const rel = cam.replace(/^\/+/, "");
        return rel ? `${pref}/${rel}` : (pref || "/");
    }

    function lerParametrosRota(blocoRota, caminho, tabela) {
        const nomes = extrairParametrosCaminho(caminho);
        const colunas = tabela && Array.isArray(tabela.colunas) ? tabela.colunas : [];
        const tiposDoBloco = typeof blocoRota.obterParametrosComTipos === "function"
            ? blocoRota.obterParametrosComTipos(caminho)
            : [];

        return nomes.map((nome) => {
            const doBloco = tiposDoBloco.find((p) => p.nome === nome);
            const coluna = colunas.find((c) => String(c.nome || "") === nome);
            return {
                nome,
                tipo: (doBloco && doBloco.tipo) || (coluna && coluna.tipo) || "texto",
                temColunaNaTabela: Boolean(coluna && coluna.tipo)
            };
        });
    }

    const CODIGOS_SUCESSO = [200, 201, 204];

    function padraoCodigoSucesso(acao) {
        if (acao === "criar") return 201;
        if (acao === "excluir") return 204;
        return 200;
    }

    function acaoAceita404(acao) {
        return acao === "buscar_por_id" || acao === "atualizar" || acao === "excluir";
    }

    function validarCompatibilidadeDTO(acao, codigoSucesso, blocoEntrada, blocoSaida, entradaDados, parametrosRota, tabela, rota, personagem, erros) {
        const tipoEntrada = blocoEntrada ? blocoEntrada.type : null;
        const tipoSaida = blocoSaida ? blocoSaida.type : null;
        const caminho = valorCampo(rota, "CAMINHO") || "(sem caminho)";
        const parametrosUrl = extrairParametrosCaminho(caminho);
        const contexto = `Rota "${caminho}" do personagem "${personagem.nome}"`;
        const camposEntrada = entradaDados && Array.isArray(entradaDados.campos) ? entradaDados.campos : [];
        const colunasTabela = tabela && Array.isArray(tabela.colunas) ? tabela.colunas : [];

        function avisar(mensagem, blocoAlvo) {
            adicionarErro(erros, `${contexto}: ${mensagem}`, blocoAlvo || rota, null, "warning");
        }

        function bloquear(mensagem, blocoAlvo, campoAlvo = null) {
            adicionarErro(erros, `${contexto}: ${mensagem}`, blocoAlvo || rota, campoAlvo, "error");
        }

        const saidaEhLista = tipoSaida === "dto_block"
            && typeof blocoSaida.obterRetornaLista === "function"
            && blocoSaida.obterRetornaLista();

        if (codigoSucesso === 201 && acao !== "criar") {
            avisar('o código 201 (criado) só faz sentido para a consulta "registrar".', rota);
        }
        if (codigoSucesso === 204 && tipoSaida === "dto_block") {
            bloquear('o código 204 (sem conteúdo) exige "Sem saída", pois não há corpo na resposta.', blocoSaida || rota);
        }

        if (acao === "buscar_por_id" || acao === "atualizar" || acao === "excluir") {
            if (parametrosRota.length === 0 && parametrosUrl.length === 0) {
                const rotuloAcao = acao === "buscar_por_id"
                    ? "buscar por id"
                    : acao === "excluir"
                        ? "deletar"
                        : "atualizar";
                avisar(`a consulta "${rotuloAcao}" precisa de pelo menos um parâmetro na URL.`, rota);
            }
        }

        if (parametrosRota.length > 0 && tipoEntrada === "dto_block") {
            if (camposEntrada.some((campo) => String(campo).toLowerCase() === "id")) {
                avisar('id vem da URL, a entrada não deve incluir o id. Use "Sem entrada" ou um DTO sem o id.', blocoEntrada);
            }
        }

        if (acao === "criar" || acao === "atualizar") {
            if (acao === "criar" && tipoEntrada === "dto_block") {
                colunasTabela
                    .filter((col) => col.obrigatorio && !col.chave_primaria && !col.automatica && col.nome)
                    .forEach((col) => {
                        if (!camposEntrada.includes(col.nome)) {
                            bloquear(`o campo ${col.nome} é obrigatório e precisa estar no DTO de entrada de registrar`, blocoEntrada);
                        }
                    });
            }

            colunasTabela
                .filter((col) => col.unico && !col.chave_primaria && col.nome)
                .forEach((col) => {
                    const estaNaEntrada = tipoEntrada === "dto_block" && camposEntrada.includes(col.nome);
                    if (!estaNaEntrada) {
                        avisar(`campo único ${col.nome} não está no DTO de entrada, então não haverá verificação de duplicidade`, blocoEntrada || rota);
                    }
                });
        }

        if (acao === "listar") {
            if (tipoSaida !== "dto_block") {
                bloquear('a consulta "buscar todos" exige um DTO de saída.', blocoSaida);
            } else if (!saidaEhLista) {
                avisar('a consulta "buscar todos" exige um DTO de saída com "retorna lista" marcado.', blocoSaida);
            }
        } else if (acao === "buscar_por_id") {
            if (tipoSaida !== "dto_block") {
                bloquear('a consulta "buscar por id" exige um DTO de saída.', blocoSaida);
            } else if (saidaEhLista) {
                avisar('a consulta "buscar por id" exige um DTO de saída sem "retorna lista" marcado.', blocoSaida);
            }
        } else if (acao === "criar" || acao === "atualizar") {
            const rotuloAcao = acao === "criar" ? "registrar" : "atualizar";
            if (tipoEntrada !== "dto_block") {
                bloquear(`a consulta "${rotuloAcao}" exige um DTO de entrada.`, blocoEntrada);
            }
            if (tipoSaida !== "dto_block") {
                bloquear("registrar e atualizar precisam retornar o registro", blocoSaida);
            } else if (saidaEhLista) {
                avisar(`a consulta "${rotuloAcao}" exige um DTO de saída sem "retorna lista" marcado.`, blocoSaida);
            }
        } else if (acao === "excluir") {
            if (tipoEntrada !== "no_entry_block") {
                avisar('a consulta "deletar" deve usar o bloco "Sem entrada".', blocoEntrada);
            }
            if (tipoSaida !== "no_output_block") {
                avisar('a consulta "deletar" deve usar o bloco "Sem saída".', blocoSaida);
            }
        }
    }

    function lerFuncao(workspace, personagem, rota, tabela, erros, nomesFuncoes, acoesConsultas, contagem) {
        const blocoFuncao = rota.getInputTargetBlock("FUNCAO");
        if (!blocoFuncao) {
            adicionarErro(erros, `A rota "${valorCampo(rota, "CAMINHO") || "(sem caminho)"}" do personagem "${personagem.nome}" precisa conter um bloco Função.`, rota);
            return null;
        }

        contagem.funcoesConectadas.push(blocoFuncao);
        const nome = valorCampo(blocoFuncao, "NOME_FUNCAO");
        const nomeValido = validarTexto(erros, blocoFuncao, "NOME_FUNCAO", `Personagem "${personagem.nome}", função`, REGEX_FUNCAO, {
            nivel: "warning",
            mensagem: `Personagem "${personagem.nome}", função: ${AVISO_FUNCAO}`
        });

        if (nome && nomesFuncoes.has(nome)) {
            adicionarErro(erros, `Personagem "${personagem.nome}": o nome de função "${nome}" está repetido.`, blocoFuncao, "NOME_FUNCAO");
        }
        if (nome) nomesFuncoes.add(nome);

        const blocoConsulta = blocoFuncao.getInputTargetBlock("CONSULTA");
        if (!blocoConsulta) {
            adicionarErro(
                erros,
                `A função "${nome || "(sem nome)"}" do personagem "${personagem.nome}" está sem Consulta. Adicione um bloco Consulta.`,
                blocoFuncao,
                null,
                "warning"
            );
            return {
                nome,
                consulta: null,
                acao: null,
                nomeValido
            };
        }

        contagem.consultasConectadas.push(blocoConsulta);
        const acao = valorCampo(blocoConsulta, "ACAO");
        if (!ACOES_CONSULTA.includes(acao)) {
            adicionarErro(erros, `Personagem "${personagem.nome}": selecione uma ação de consulta válida.`, blocoConsulta, "ACAO");
        }

        if (acao && acoesConsultas.has(acao)) {
            adicionarErro(erros, `Personagem "${personagem.nome}": a consulta "${acao}" está repetida.`, blocoConsulta, "ACAO");
        }
        if (acao) acoesConsultas.add(acao);

        if ((acao === "criar" || acao === "atualizar") && (!tabela || !Array.isArray(tabela.colunas) || tabela.colunas.length < 1)) {
            adicionarErro(
                erros,
                `A consulta "${acao}" da função "${nome || "(sem nome)"}" exige que a Tabela do personagem "${personagem.nome}" tenha pelo menos uma coluna.`,
                blocoConsulta,
                "ACAO"
            );
        }

        return {
            nome,
            consulta: { acao },
            acao,
            nomeValido
        };
    }

    function lerRotas(workspace, personagem, raiz, tabela, prefixo, erros) {
        const todasRotas = todosOsBlocos(workspace, "api_route");
        const rotasConectadas = percorrerPilha(raiz ? raiz.getInputTargetBlock("ROTAS") : null);
        const rotas = [];
        const nomesFuncoes = new Set();
        const acoesConsultas = new Set();
        const urlsFinaisVistas = new Set();
        const contagem = {
            funcoesConectadas: [],
            consultasConectadas: [],
            dtosConectados: [],
            blocosSemDadosConectados: []
        };

        if (todasRotas.length !== rotasConectadas.length) {
            adicionarErro(erros, `O personagem "${personagem.nome}" possui rota(s) fora da pilha Rotas do bloco Personagem.`);
        }

        const regraCaminho = prefixo !== null ? /^\S*$/ : /^\/\S*$/;

        rotasConectadas.forEach((bloco) => {
            const metodo = valorCampo(bloco, "METODO");
            const caminhoBruto = valorCampo(bloco, "CAMINHO");
            const caminho = prefixo !== null ? caminhoBruto.replace(/^\/+/, "") : caminhoBruto;

            if (!METODOS_HTTP.includes(metodo)) {
                adicionarErro(erros, `Personagem "${personagem.nome}": selecione um método HTTP válido.`, bloco, "METODO");
            }
            if (prefixo === null) {
                validarTexto(erros, bloco, "CAMINHO", `Personagem "${personagem.nome}", rota`, regraCaminho);
            } else if (/\s/.test(caminho)) {
                adicionarErro(erros, `Personagem "${personagem.nome}", rota: o campo "caminho" não pode conter espaços.`, bloco, "CAMINHO");
            }

            const urlFinal = montarUrlFinal(prefixo, caminho);
            if (urlsFinaisVistas.has(urlFinal)) {
                adicionarErro(
                    erros,
                    `Rota "${urlFinal}" do personagem "${personagem.nome}": URL final duplicada neste personagem.`,
                    bloco,
                    "CAMINHO",
                    "warning"
                );
            }
            urlsFinaisVistas.add(urlFinal);

            const parametrosComMeta = lerParametrosRota(bloco, caminho, tabela);
            parametrosComMeta.forEach((param) => {
                if (!param.temColunaNaTabela) {
                    adicionarErro(
                        erros,
                        `Rota "${urlFinal}" do personagem "${personagem.nome}": o parâmetro "${param.nome}" não existe na Tabela do personagem.`,
                        bloco,
                        null,
                        "warning"
                    );
                }
            });
            const parametros = parametrosComMeta.map(({ nome, tipo }) => ({ nome, tipo }));

            const blocoEntrada = bloco.getInputTargetBlock("ENTRADA");
            const blocoSaida = bloco.getInputTargetBlock("SAIDA");
            const entrada = lerDTO(bloco, "ENTRADA", personagem, erros, contagem);
            const saida = lerDTO(bloco, "SAIDA", personagem, erros, contagem);

            const funcao = lerFuncao(
                workspace,
                personagem,
                bloco,
                tabela,
                erros,
                nomesFuncoes,
                acoesConsultas,
                contagem
            );

            const acao = funcao ? funcao.acao : null;
            const codigoBruto = Number(valorCampo(bloco, "CODIGO_SUCESSO"));
            const codigoSucesso = CODIGOS_SUCESSO.includes(codigoBruto)
                ? codigoBruto
                : padraoCodigoSucesso(acao);
            const erroNaoEncontrado = acaoAceita404(acao)
                ? valorCampo(bloco, "ERRO_404") === "TRUE"
                : false;

            if (acao) {
                validarCompatibilidadeDTO(acao, codigoSucesso, blocoEntrada, blocoSaida, entrada, parametros, tabela, bloco, personagem, erros);
            } else if (codigoSucesso === 204 && blocoSaida && blocoSaida.type === "dto_block") {
                adicionarErro(
                    erros,
                    `Rota "${caminho || "(sem caminho)"}" do personagem "${personagem.nome}": o código 204 (sem conteúdo) exige "Sem saída", pois não há corpo na resposta.`,
                    blocoSaida,
                    null,
                    "error"
                );
            }

            const errosRota = typeof bloco.obterErrosDaRota === "function"
                ? bloco.obterErrosDaRota().map(({ codigo, mensagem }) => ({ codigo, mensagem }))
                : [
                    ...(erroNaoEncontrado ? [{ codigo: 404, mensagem: `${personagem.nome} não encontrado` }] : []),
                    ...(((blocoEntrada && blocoEntrada.type === "dto_block") || parametros.length > 0)
                        ? [{ codigo: 422, mensagem: "Dados inválidos" }]
                        : []),
                    { codigo: 500, mensagem: "Erro interno do servidor" }
                ];

            rotas.push({
                metodo,
                caminho,
                parametros,
                codigo_sucesso: codigoSucesso,
                erro_nao_encontrado: erroNaoEncontrado,
                erros: errosRota,
                entrada,
                saida,
                funcao: funcao ? {
                    nome: funcao.nome,
                    consulta: funcao.consulta
                } : null
            });
        });

        const todasFuncoes = todosOsBlocos(workspace, "route_function");
        if (todasFuncoes.length !== contagem.funcoesConectadas.length) {
            adicionarErro(erros, `O personagem "${personagem.nome}" possui bloco(s) Função fora de uma Rota.`);
        }

        const todasConsultas = todosOsBlocos(workspace, "repository_query");
        if (todasConsultas.length !== contagem.consultasConectadas.length) {
            adicionarErro(erros, `O personagem "${personagem.nome}" possui bloco(s) Consulta fora de uma Função.`);
        }

        const todosDtos = todosOsBlocos(workspace, "dto_block");
        if (todosDtos.length !== contagem.dtosConectados.length) {
            adicionarErro(erros, `O personagem "${personagem.nome}" possui DTO(s) fora dos encaixes Entrada ou Saída de uma Rota.`);
        }

        const todosSemEntrada = todosOsBlocos(workspace, "no_entry_block");
        const todosSemSaida = todosOsBlocos(workspace, "no_output_block");
        const blocosSemDadosNoWorkspace = todosSemEntrada.concat(todosSemSaida);
        if (blocosSemDadosNoWorkspace.length !== contagem.blocosSemDadosConectados.length) {
            adicionarErro(erros, `O personagem "${personagem.nome}" possui bloco(s) Sem entrada/Sem saída fora de uma Rota.`);
        }

        return rotas;
    }

    function validarPersonagemDeDados(personagem, erros) {
        const dados = personagem.dados || {};
        const tabela = dados.tabela || null;
        if (!tabela || !tabela.nome || !REGEX_FUNCAO.test(tabela.nome)) {
            adicionarErro(erros, `O personagem "${personagem.nome}" precisa ter uma Tabela com nome válido.`);
        }
        const colunas = tabela && Array.isArray(tabela.colunas) ? tabela.colunas : [];
        if (colunas.length === 0) {
            adicionarErro(erros, `A tabela do personagem "${personagem.nome}" precisa ter pelo menos uma coluna.`);
        }
        const nomesColunas = new Set();
        colunas.forEach((col) => {
            if (!col.nome) return;
            if (!col.chave_primaria && !col.automatica && nomesColunas.has(col.nome)) {
                adicionarErro(erros, `Personagem "${personagem.nome}", coluna: o nome "${col.nome}" está duplicado.`);
            }
            nomesColunas.add(col.nome);
            if (tabela && tabela.datas_automaticas && !col.automatica && (col.nome === "criado_em" || col.nome === "atualizado_em")) {
                adicionarErro(erros, `Personagem "${personagem.nome}", coluna: já existe uma coluna ${col.nome}`);
            }
        });

        const rels = tabela && tabela.relacionamentos && tabela.relacionamentos.ativo
            ? (tabela.relacionamentos.lista || [])
            : [];
        const chavesVistas = new Set();
        rels.forEach((rel) => {
            const chave = `${rel.coluna_local}|${rel.tabela_alvo}|${rel.coluna_alvo}`;
            if (rel.tabela_alvo && rel.coluna_local && rel.coluna_alvo) {
                if (chavesVistas.has(chave)) {
                    adicionarErro(erros, `Personagem "${personagem.nome}": relacionamento duplicado (${rel.coluna_local} → ${rel.tabela_alvo}.${rel.coluna_alvo}).`);
                }
                chavesVistas.add(chave);
            }
        });

        return {
            nome: personagem.nome,
            ...(dados.prefixo !== undefined ? { prefixo: dados.prefixo } : {}),
            tabela: tabela ? {
                nome: tabela.nome || personagem.nome,
                datas_automaticas: Boolean(tabela.datas_automaticas),
                exclusao_logica: Boolean(tabela.exclusao_logica),
                colunas: colunas.map((c) => ({ ...c })),
                relacionamentos: tabela.relacionamentos
                    ? { ativo: Boolean(tabela.relacionamentos.ativo), lista: (tabela.relacionamentos.lista || []).map((r) => ({ ...r })) }
                    : { ativo: false, lista: [] }
            } : null,
            rotas: Array.isArray(dados.rotas) ? dados.rotas : []
        };
    }

    function lerPersonagem(personagem, erros) {
        if (!personagem.workspace) {
            return validarPersonagemDeDados(personagem, erros);
        }
        const workspace = personagem.workspace;
        const raizes = todosOsBlocos(workspace, "character_root");
        const raiz = raizes[0] || null;

        if (raizes.length !== 1) {
            adicionarErro(erros, `O personagem "${personagem.nome}" precisa ter exatamente um bloco Personagem.`);
        }

        const tabela = lerTabela(workspace, personagem, raiz, erros);
        const prefixo = lerPrefixo(workspace, raiz, erros);
        const rotas = lerRotas(workspace, personagem, raiz, tabela, prefixo, erros);

        const resultado = {
            nome: personagem.nome,
            tabela,
            rotas
        };
        if (prefixo !== null) {
            resultado.prefixo = prefixo;
        }
        return resultado;
    }

    // ---------------------------------------------------------------------
    // Configurações da aplicação
    // ---------------------------------------------------------------------

    function lerDependencias(workspace, raizAplicacao, erros) {
        const todosContainers = todosOsBlocos(workspace, "dependencies_container");
        const container = raizAplicacao ? raizAplicacao.getInputTargetBlock("DEPENDENCIAS") : null;
        const todosPacotes = todosOsBlocos(workspace, "package_item");
        const pacotesConectados = container
            ? percorrerPilha(container.getInputTargetBlock("PACOTES"))
            : [];
        const resultado = [];

        if (todosContainers.length > 1) {
            adicionarErro(erros, "A Aplicação aceita somente um contêiner Dependências.");
        }
        if (todosContainers.some((bloco) => bloco !== container)) {
            adicionarErro(erros, "Conecte o bloco Dependências ao encaixe Dependências da Aplicação.");
        }
        if (todosPacotes.length !== pacotesConectados.length) {
            adicionarErro(erros, "Todos os blocos Pacote precisam estar dentro do contêiner Dependências.");
        }

        const pacotesVistos = new Set();
        pacotesConectados.forEach((bloco) => {
            const pacote = valorCampo(bloco, "PACOTE");
            if (!PACOTES_PERMITIDOS.includes(pacote)) {
                adicionarErro(erros, "Selecione um pacote disponível na lista.", bloco, "PACOTE");
            }
            if (pacotesVistos.has(pacote)) {
                adicionarErro(erros, `O pacote "${pacote}" está repetido no contêiner Dependências.`, bloco, "PACOTE");
            }
            pacotesVistos.add(pacote);
            if (pacote && !resultado.includes(pacote)) resultado.push(pacote);
        });

        return resultado;
    }

    function lerBanco(workspace, raizAplicacao, erros) {
        const containers = todosOsBlocos(workspace, "database_container");
        const container = raizAplicacao ? raizAplicacao.getInputTargetBlock("BANCO") : null;
        const blocosPostgres = todosOsBlocos(workspace, "db_postgres");
        const blocosMysql = todosOsBlocos(workspace, "db_mysql");
        const todosBancos = blocosPostgres.concat(blocosMysql);

        if (containers.length !== 1) {
            adicionarErro(erros, containers.length === 0
                ? "Adicione o contêiner Banco de dados no encaixe da Aplicação."
                : "A Aplicação deve possuir exatamente um contêiner Banco de dados.");
        }
        if (!container || containers[0] !== container) {
            adicionarErro(erros, "Conecte o contêiner Banco de dados ao encaixe da Aplicação.");
        }

        const bancoConectado = container ? container.getInputTargetBlock("DATABASE") : null;
        if (!bancoConectado) {
            adicionarErro(erros, "Escolha um bloco Postgres ou MySQL dentro do contêiner Banco de dados.");
        }
        if (todosBancos.length !== 1) {
            adicionarErro(erros, todosBancos.length === 0
                ? "O projeto precisa ter exatamente um banco: Postgres ou MySQL."
                : "Postgres e MySQL são exclusivos: mantenha somente um bloco de banco.");
        }
        if (bancoConectado && (todosBancos.length !== 1 || todosBancos[0] !== bancoConectado)) {
            adicionarErro(erros, "O único bloco de banco deve estar conectado ao contêiner Banco de dados.");
        }

        if (!bancoConectado || !TIPOS_BANCO[bancoConectado.type]) return null;

        const host = valorCampo(bancoConectado, "HOST");
        const portaTexto = valorCampo(bancoConectado, "PORTA");
        const nome = valorCampo(bancoConectado, "BANCO");
        const usuario = valorCampo(bancoConectado, "USUARIO");
        const senha = valorCampo(bancoConectado, "SENHA");
        const porta = Number(portaTexto);

        validarTexto(erros, bancoConectado, "HOST", "Configuração do banco");
        validarTexto(erros, bancoConectado, "BANCO", "Configuração do banco");
        validarTexto(erros, bancoConectado, "USUARIO", "Configuração do banco");
        validarTexto(erros, bancoConectado, "SENHA", "Configuração do banco");

        if (!Number.isInteger(porta) || porta < 1 || porta > 65535) {
            adicionarErro(erros, "Configuração do banco: a porta deve ser um número entre 1 e 65535.", bancoConectado, "PORTA");
        }

        return {
            tipo: TIPOS_BANCO[bancoConectado.type],
            host,
            porta: Number.isFinite(porta) ? porta : 0,
            nome,
            usuario,
            senha
        };
    }

    function validarNomeAplicacao(nome, erros, bloco) {
        if (!nome || !/^[a-z][a-z0-9_-]*$/.test(nome)) {
            adicionarErro(
                erros,
                "O nome da aplicação deve começar com letra minúscula e conter somente letras minúsculas, números, hífen ou underscore.",
                bloco,
                "NOME"
            );
        }
    }

    /** Recebe os workspaces e devolve o JSON final e todos os erros. */
    function gerar({ workspaceAplicacao, personagens, marcarErros = true }) {
        const erros = [];
        erros.avisos = [];

        if (marcarErros) {
            limparMarcacoes(workspaceAplicacao);
            (personagens || []).forEach((personagem) => limparMarcacoes(personagem.workspace));
        }

        const raizesAplicacao = todosOsBlocos(workspaceAplicacao, "application_root");
        const raizAplicacao = raizesAplicacao[0] || null;
        if (raizesAplicacao.length !== 1) {
            adicionarErro(erros, "O projeto deve possuir exatamente um bloco Aplicação.");
        }

        // Sem o chapéu Aplicação, valide apenas sua ausência. Não mostre também
        // o aviso de Banco de dados faltando, pois ainda não existe encaixe para ele.
        const nomeAplicacao = raizAplicacao ? valorCampo(raizAplicacao, "NOME") : "";
        let dependencias = [];
        let banco = null;

        if (raizAplicacao) {
            validarNomeAplicacao(nomeAplicacao, erros, raizAplicacao);
            dependencias = lerDependencias(workspaceAplicacao, raizAplicacao, erros);
            banco = lerBanco(workspaceAplicacao, raizAplicacao, erros);
        }

        // O driver é selecionado pelo tipo de banco, sem bloco Pacote manual.
        if (banco && DRIVERS_BANCO[banco.tipo] && !dependencias.includes(DRIVERS_BANCO[banco.tipo])) {
            dependencias.push(DRIVERS_BANCO[banco.tipo]);
        }

        const listaPersonagens = personagens || [];
        const personagensGerados = listaPersonagens.map((personagem) => lerPersonagem(personagem, erros));

        // Valida relacionamentos entre tabelas.
        personagensGerados.forEach((pOrigem) => {
            const rels = pOrigem.tabela && pOrigem.tabela.relacionamentos && pOrigem.tabela.relacionamentos.ativo
                ? pOrigem.tabela.relacionamentos.lista
                : [];
            const colunasOrigem = pOrigem.tabela && Array.isArray(pOrigem.tabela.colunas)
                ? pOrigem.tabela.colunas
                : [];
            const nomeTabelaOrigem = pOrigem.tabela ? pOrigem.tabela.nome : pOrigem.nome;

            rels.forEach((rel) => {
                const pAlvo = personagensGerados.find((p) => (p.tabela && p.tabela.nome === rel.tabela_alvo) || p.nome === rel.tabela_alvo);
                if (!rel.tabela_alvo || !pAlvo || !pAlvo.tabela) {
                    adicionarErro(
                        erros,
                        `Personagem "${pOrigem.nome}", relacionamento: a tabela alvo "${rel.tabela_alvo || "(vazia)"}" não existe mais no projeto.`
                    );
                    return;
                }

                if (pAlvo === pOrigem || rel.tabela_alvo === nomeTabelaOrigem) {
                    adicionarErro(
                        erros,
                        `Personagem "${pOrigem.nome}": relacionamento de auto-referência com a própria tabela "${nomeTabelaOrigem}".`,
                        null,
                        null,
                        "warning"
                    );
                }

                const colunasAlvo = Array.isArray(pAlvo.tabela.colunas) ? pAlvo.tabela.colunas : [];
                const colAlvoObj = colunasAlvo.find((c) => c.nome === rel.coluna_alvo);
                if (!rel.coluna_alvo || !colAlvoObj) {
                    adicionarErro(
                        erros,
                        `Personagem "${pOrigem.nome}", relacionamento: a coluna "${rel.coluna_alvo || "(vazia)"}" não existe na tabela "${pAlvo.tabela.nome}".`
                    );
                }

                const colLocalObj = colunasOrigem.find((c) => c.nome === rel.coluna_local);
                if (rel.tipo !== "muitos_para_muitos") {
                    if (!rel.coluna_local || !colLocalObj) {
                        adicionarErro(
                            erros,
                            `Personagem "${pOrigem.nome}", relacionamento: a coluna local "${rel.coluna_local || "(vazia)"}" não existe na tabela "${nomeTabelaOrigem}".`
                        );
                    } else if (colAlvoObj && colLocalObj.tipo !== colAlvoObj.tipo) {
                        adicionarErro(
                            erros,
                            `Personagem "${pOrigem.nome}", relacionamento: tipos incompatíveis entre "${colLocalObj.nome}" (${colLocalObj.tipo}) e "${pAlvo.tabela.nome}.${colAlvoObj.nome}" (${colAlvoObj.tipo}).`
                        );
                    }
                }
            });
        });

        const payload = {
            versao_contrato: 8,
            projeto: {
                nome: nomeAplicacao,
                banco,
                dependencias
            },
            personagens: personagensGerados
        };

        return { payload, erros, avisos: erros.avisos };
    }

    window.ProjectGenerator = { gerar };
})();
