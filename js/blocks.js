/*
 * Definições dos blocos personalizados do FastAPI Blocks.
 * Os encaixes usam tipos de conexão para aceitar somente os blocos previstos.
 */
(function () {
    "use strict";

    const CORES = {
        aplicacao: "#64748b",   // Cinza-azulado
        dependencias: "#3b82f6", // Azul
        banco: "#0f9f91",       // Verde-água
        personagem: "#22a06b",  // Verde
        tabela: "#22a06b",
        rota: "#1e4e8c",        // Azul-escuro
        funcao: "#5b8fd6",      // Azul mais claro para a função
        dto: "#159b9a",         // Verde-azulado, diferente da Tabela
        consulta: "#8b5cf6"     // Roxo
    };

    const PACOTES = [
        ["fastapi", "fastapi"],
        ["uvicorn", "uvicorn"],
        ["sqlalchemy", "sqlalchemy"],
        ["pydantic", "pydantic"],
        ["python-dotenv", "python-dotenv"]
    ];

    // O valor real é mantido pelo Blockly, mas o texto mostrado no bloco é mascarado.
    function criarCampoSenha() {
        const campo = new Blockly.FieldTextInput("");
        campo.getText = function () {
            const valor = this.getValue() || "";
            return valor ? "•".repeat(Math.min(valor.length, 12)) : "";
        };

        const abrirEditorOriginal = campo.showEditor_.bind(campo);
        campo.showEditor_ = function (...args) {
            const resultado = abrirEditorOriginal(...args);
            if (this.htmlInput_) {
                this.htmlInput_.type = "password";
            }
            return resultado;
        };

        return campo;
    }

    // ---------------------------------------------------------------------
    // Aplicação e configurações globais
    // ---------------------------------------------------------------------

    Blockly.Blocks.application_root = {
        init: function () {
            this.appendDummyInput("CABECALHO")
                .appendField("Aplicação")
                .appendField("nome")
                .appendField(new Blockly.FieldTextInput("minha-api"), "NOME");

            this.appendStatementInput("DEPENDENCIAS")
                .setCheck("DEPENDENCIES_CONTAINER")
                .appendField("Dependências");

            this.appendStatementInput("BANCO")
                .setCheck("DATABASE_CONTAINER")
                .appendField("Banco de dados");

            this.setColour(CORES.aplicacao);
            this.hat = "cap"; // Chapéu visual do início do projeto.
            this.setTooltip("Bloco inicial do projeto. Configure o nome, as dependências e o banco de dados.");
            this.setHelpUrl("");
            this.setInputsInline(false);
            // A instância no workspace principal é bloqueada pelo app.js.
            // A cópia do flyout permanece arrastável para que a tentativa seja detectada.
            this.contextMenu = false;
        }
    };

    // Contêiner de dependências: recebe somente blocos Pacote.
    Blockly.Blocks.dependencies_container = {
        init: function () {
            this.appendDummyInput()
                .appendField("Dependências");

            this.appendStatementInput("PACOTES")
                .setCheck("PACKAGE")
                .appendField("Pacotes Python");

            this.setPreviousStatement(true, "DEPENDENCIES_CONTAINER");
            this.setColour(CORES.dependencias);
            this.setTooltip("Contêiner de pacotes. Encaixe somente blocos Pacote nesta área.");
            this.setInputsInline(false);
        }
    };

    // Cada pacote é um bloco separado com uma opção fechada de valores.
    Blockly.Blocks.package_item = {
        init: function () {
            this.appendDummyInput()
                .appendField("Pacote")
                .appendField(new Blockly.FieldDropdown(PACOTES), "PACOTE");

            this.setPreviousStatement(true, "PACKAGE");
            this.setNextStatement(true, "PACKAGE");
            this.setColour(CORES.dependencias);
            this.setTooltip("Pacote Python que será incluído nas dependências do projeto.");
        }
    };

    // Contêiner de banco: recebe somente um bloco Postgres ou MySQL.
    Blockly.Blocks.database_container = {
        init: function () {
            this.appendDummyInput()
                .appendField("Banco de dados");

            this.appendStatementInput("DATABASE")
                .setCheck("DATABASE")
                .appendField("Conexão");

            this.setPreviousStatement(true, "DATABASE_CONTAINER");
            this.setColour(CORES.banco);
            this.setTooltip("Encaixe um único bloco Postgres ou MySQL. O driver é definido automaticamente.");
            this.setInputsInline(false);
        }
    };

    function adicionarCamposBanco(bloco, titulo, portaPadrao) {
        bloco.appendDummyInput()
            .appendField(titulo);

        bloco.appendDummyInput()
            .appendField("host")
            .appendField(new Blockly.FieldTextInput("localhost"), "HOST")
            .appendField("porta")
            .appendField(new Blockly.FieldNumber(portaPadrao, 1, 65535, 1), "PORTA");

        bloco.appendDummyInput()
            .appendField("nome do banco")
            .appendField(new Blockly.FieldTextInput(""), "BANCO");

        bloco.appendDummyInput()
            .appendField("usuário")
            .appendField(new Blockly.FieldTextInput(""), "USUARIO");

        bloco.appendDummyInput()
            .appendField("senha")
            .appendField(criarCampoSenha(), "SENHA");

        // Sem conexão seguinte: não é possível empilhar um segundo banco no contêiner.
        bloco.setPreviousStatement(true, "DATABASE");
        bloco.setColour(CORES.banco);
        bloco.setInputsInline(false);
    }

    Blockly.Blocks.db_postgres = {
        init: function () {
            adicionarCamposBanco(this, "Postgres", 5432);
            this.setTooltip("Configura uma conexão PostgreSQL. O driver psycopg será incluído automaticamente.");
        }
    };

    Blockly.Blocks.db_mysql = {
        init: function () {
            adicionarCamposBanco(this, "MySQL", 3306);
            this.setTooltip("Configura uma conexão MySQL. O driver pymysql será incluído automaticamente.");
        }
    };

    // ---------------------------------------------------------------------
    // Estrutura dos personagens
    // ---------------------------------------------------------------------

    Blockly.Blocks.character_root = {
        init: function () {
            let nome = "personagem";
            if (window.FastAPIBlocks && typeof window.FastAPIBlocks.getActiveCharacterName === "function") {
                nome = window.FastAPIBlocks.getActiveCharacterName();
            }

            this.appendDummyInput("CABECALHO")
                .appendField(new Blockly.FieldLabelSerializable(`Personagem: ${nome}`), "NOME_PERSONAGEM");

            this.appendStatementInput("TABELA")
                .setCheck("TABLE_CONTAINER")
                .appendField("Tabela");

            this.appendStatementInput("PREFIXO")
                .setCheck("ROUTE_PREFIX")
                .appendField("Prefixo");

            this.appendStatementInput("ROTAS")
                .setCheck("ROUTE")
                .appendField("Rotas");

            this.setColour(CORES.personagem);
            this.hat = "cap"; // Formato de chapéu para marcar o início do personagem.
            this.setTooltip("Início do personagem. Organize uma Tabela, um Prefixo e uma pilha de Rotas.");
            this.setInputsInline(false);
            // A instância no workspace principal é bloqueada pelo app.js.
            // A cópia do flyout permanece arrastável para que a tentativa seja detectada.
            this.contextMenu = false;
        }
    };

    function obterOutrasTabelasInfo() {
        if (window.FastAPIBlocks && typeof window.FastAPIBlocks.getOtherTablesInfo === "function") {
            return window.FastAPIBlocks.getOtherTablesInfo();
        }
        return [];
    }

    function obterRelacionamentosEntrantes() {
        if (window.FastAPIBlocks && typeof window.FastAPIBlocks.getIncomingRelations === "function") {
            return window.FastAPIBlocks.getIncomingRelations();
        }
        return [];
    }

    function obterRelacionamentosDoEstadoAtivo() {
        if (window.FastAPIBlocks && typeof window.FastAPIBlocks.getActiveRelationships === "function") {
            return window.FastAPIBlocks.getActiveRelationships();
        }
        return { ativo: false, lista: [] };
    }

    function salvarRelacionamentosNoEstadoAtivo(ativo, lista) {
        if (window.FastAPIBlocks && typeof window.FastAPIBlocks.setActiveRelationships === "function") {
            window.FastAPIBlocks.setActiveRelationships(ativo, lista);
        }
    }

    const TIPOS_RELACIONAMENTO_OPCOES = [
        ["um para um", "um_para_um"],
        ["um para muitos", "um_para_muitos"],
        ["muitos para muitos", "muitos_para_muitos"]
    ];

    function atualizarValorCampoSeguro(campo, valor, nomeCampo) {
        if (!campo || typeof campo.setValue !== "function") {
            console.warn(`Campo de relacionamento "${nomeCampo}" indisponível para atualização visual.`);
            return;
        }
        const alvo = String(valor || "");
        if (typeof campo.getValue === "function" && campo.getValue() === alvo) {
            return;
        }
        campo.setValue(alvo);
    }

    function pluralSimples(palavra) {
        const p = String(palavra || "").trim();
        if (!p) return "itens";
        return p.endsWith("s") ? p : `${p}s`;
    }

    // O bloco Tabela só pode ocupar o encaixe Tabela do personagem.
    Blockly.Blocks.entity_table = {
        init: function () {
            let nomeInicial = "tabela";
            if (window.FastAPIBlocks && typeof window.FastAPIBlocks.getActiveCharacterName === "function") {
                nomeInicial = window.FastAPIBlocks.getActiveCharacterName().toLowerCase();
            }

            this.relacionamentos = [];
            this.relacionadosCache = [];

            this.appendDummyInput()
                .appendField("Tabela")
                .appendField("nome")
                .appendField(new Blockly.FieldTextInput(nomeInicial), "NOME");

            this.appendDummyInput("OPCOES_TABELA")
                .appendField(new Blockly.FieldCheckbox("FALSE"), "DATAS_AUTOMATICAS")
                .appendField("datas automáticas")
                .appendField(new Blockly.FieldCheckbox("FALSE"), "EXCLUSAO_LOGICA")
                .appendField("exclusão lógica")
                .appendField(new Blockly.FieldCheckbox("FALSE", (novoValor) => {
                    const marcado = novoValor === true || novoValor === "TRUE";
                    const estadoAtual = obterRelacionamentosDoEstadoAtivo();
                    if (!marcado && estadoAtual.lista.length > 0) {
                        const temPreenchido = estadoAtual.lista.some((r) => r.coluna_local || r.tabela_alvo || r.coluna_alvo);
                        if (temPreenchido && !window.confirm("Desmarcar \"tem relacionamentos\" vai descartar a lista de relacionamentos. Deseja continuar?")) {
                            return "TRUE";
                        }
                        this.relacionamentos = [];
                        salvarRelacionamentosNoEstadoAtivo(false, []);
                    } else {
                        salvarRelacionamentosNoEstadoAtivo(marcado, this.relacionamentos || []);
                    }
                    window.setTimeout(() => this.atualizarRelacionamentosUI(marcado), 0);
                    return novoValor;
                }), "TEM_RELACIONAMENTOS")
                .appendField("tem relacionamentos");

            this.appendStatementInput("COLUNAS")
                .setCheck("COLUMN")
                .appendField("Colunas");

            this.appendDummyInput("RELACIONAMENTOS_CABECALHO")
                .appendField("Relacionamentos")
                .appendField(criarCampoBotao("+ relacionamento", "blockly-param-btn", (bloco) => {
                    bloco.adicionarRelacionamento();
                }), "BTN_ADD_REL");

            this.setPreviousStatement(true, "TABLE_CONTAINER");
            this.setColour(CORES.tabela);
            this.setTooltip("Define a entidade do banco. Encaixe blocos Coluna e configure relacionamentos.");
            this.setInputsInline(false);
            this.atualizarRelacionamentosUI(false);
        },

        saveExtraState: function () {
            return {
                relacionamentos: (this.relacionamentos || []).map((r) => ({
                    coluna_local: String(r.coluna_local || ""),
                    tabela_alvo: String(r.tabela_alvo || ""),
                    coluna_alvo: String(r.coluna_alvo || ""),
                    tipo: String(r.tipo || "um_para_muitos")
                }))
            };
        },

        loadExtraState: function (estado) {
            this.relacionamentos = Array.isArray(estado && estado.relacionamentos)
                ? estado.relacionamentos.map((r) => ({
                    coluna_local: String((r && r.coluna_local) || ""),
                    tabela_alvo: String((r && r.tabela_alvo) || ""),
                    coluna_alvo: String((r && r.coluna_alvo) || ""),
                    tipo: String((r && r.tipo) || "um_para_muitos")
                }))
                : [];
            this.atualizarRelacionamentosUI();
        },

        definirRelacionamentos: function (lista, ativo) {
            this.relacionamentos = Array.isArray(lista)
                ? lista.map((r) => ({
                    coluna_local: String((r && r.coluna_local) || ""),
                    tabela_alvo: String((r && r.tabela_alvo) || ""),
                    coluna_alvo: String((r && r.coluna_alvo) || ""),
                    tipo: String((r && r.tipo) || "um_para_muitos")
                }))
                : [];
            if (this.getField("TEM_RELACIONAMENTOS")) {
                this.setFieldValue(ativo ? "TRUE" : "FALSE", "TEM_RELACIONAMENTOS");
            }
            this.atualizarRelacionamentosUI(Boolean(ativo));
        },

        obterRelacionamentos: function () {
            const ativo = this.getFieldValue("TEM_RELACIONAMENTOS") === "TRUE";
            return {
                ativo,
                lista: ativo ? (this.relacionamentos || []).map((r) => ({ ...r })) : []
            };
        },

        adicionarRelacionamento: function () {
            const workspace = this.workspace;
            encerrarGestoAtual(workspace);
            window.setTimeout(() => {
                encerrarGestoAtual(workspace);
                const outras = obterOutrasTabelasInfo();
                const primeira = outras[0] || null;
                const tabelaAlvo = primeira ? primeira.nomeTabela : "";
                const colunaAlvo = primeira && primeira.colunas.some((c) => c.nome === "id")
                    ? "id"
                    : (primeira && primeira.colunas[0] ? primeira.colunas[0].nome : "id");
                const estado = obterRelacionamentosDoEstadoAtivo();
                const novaLista = estado.lista.slice();
                novaLista.push({
                    coluna_local: "",
                    tabela_alvo: tabelaAlvo,
                    coluna_alvo: colunaAlvo,
                    tipo: "um_para_muitos"
                });
                this.relacionamentos = novaLista;
                salvarRelacionamentosNoEstadoAtivo(true, novaLista);
                this.atualizarRelacionamentosUI(true);
            }, 0);
        },

        removerRelacionamento: function (indice) {
            const workspace = this.workspace;
            encerrarGestoAtual(workspace);
            window.setTimeout(() => {
                encerrarGestoAtual(workspace);
                const estado = obterRelacionamentosDoEstadoAtivo();
                const novaLista = estado.lista.slice();
                novaLista.splice(indice, 1);
                this.relacionamentos = novaLista;
                salvarRelacionamentosNoEstadoAtivo(estado.ativo, novaLista);
                this.atualizarRelacionamentosUI(estado.ativo);
            }, 0);
        },

        criarColunaFkParaRelacionamento: function (indice) {
            const workspace = this.workspace;
            encerrarGestoAtual(workspace);
            window.setTimeout(() => {
                encerrarGestoAtual(workspace);
                const estado = obterRelacionamentosDoEstadoAtivo();
                const novaLista = estado.lista.slice();
                const rel = novaLista[indice];
                if (!rel || !rel.tabela_alvo || !workspace) return;
                const nomeCol = `${rel.tabela_alvo}_id`;
                const outras = obterOutrasTabelasInfo();
                const infoAlvo = outras.find((t) => t.nomeTabela === rel.tabela_alvo || t.nomePersonagem === rel.tabela_alvo);
                const colAlvoObj = infoAlvo ? infoAlvo.colunas.find((c) => c.nome === rel.coluna_alvo) : null;
                const tipoFk = (colAlvoObj && colAlvoObj.tipo) || "inteiro";

                const colunasAtuais = lerColunasTabelaDoWorkspace(workspace);
                const jaExiste = colunasAtuais.some((c) => c.nome === nomeCol);
                if (!jaExiste) {
                    const novaCol = workspace.newBlock("entity_column");
                    novaCol.ehFkAutomatica = true;
                    novaCol.setFieldValue(nomeCol, "NOME");
                    novaCol.setFieldValue(tipoFk, "TIPO");
                    if (rel.tipo === "um_para_um" && novaCol.getField("UNICO")) {
                        novaCol.setFieldValue("TRUE", "UNICO");
                    }
                    novaCol.initSvg();
                    let ultimo = this.getInputTargetBlock("COLUNAS");
                    while (ultimo && ultimo.getNextBlock()) {
                        ultimo = ultimo.getNextBlock();
                    }
                    if (ultimo && ultimo.nextConnection) {
                        ultimo.nextConnection.connect(novaCol.previousConnection);
                    } else if (this.getInput("COLUNAS")) {
                        this.getInput("COLUNAS").connection.connect(novaCol.previousConnection);
                    }
                    novaCol.setDeletable(false);
                    if (typeof novaCol.atualizarIndicadores === "function") novaCol.atualizarIndicadores();
                    novaCol.render();
                }

                novaLista[indice] = { ...rel, coluna_local: nomeCol };
                this.relacionamentos = novaLista;
                salvarRelacionamentosNoEstadoAtivo(estado.ativo, novaLista);
                if (rel.tipo === "um_para_um") {
                    this.garantirUnicoEmColunaLocal(nomeCol, true);
                }
                this.atualizarRelacionamentosUI(estado.ativo);
            }, 0);
        },

        garantirUnicoEmColunaLocal: function (nomeCol, avisar = false) {
            if (!nomeCol || !this.workspace) return;
            let cursor = this.getInputTargetBlock("COLUNAS");
            while (cursor) {
                if (cursor.type === "entity_column" && cursor.getFieldValue("NOME") === nomeCol) {
                    if (cursor.getFieldValue("UNICO") !== "TRUE") {
                        cursor.setFieldValue("TRUE", "UNICO");
                        if (typeof cursor.atualizarIndicadores === "function") cursor.atualizarIndicadores();
                        if (avisar && window.FastAPIBlocks && typeof window.FastAPIBlocks.notify === "function") {
                            window.FastAPIBlocks.notify(`Coluna "${nomeCol}" marcada como único automaticamente (relacionamento um para um).`, "warning");
                        }
                    }
                    break;
                }
                cursor = cursor.getNextBlock();
            }
        },

        formatarResumoRelacao: function (rel) {
            const minhaTabela = String(this.getFieldValue("NOME") || "tabela").trim() || "tabela";
            const colLocal = rel.coluna_local || "?";
            const tabAlvo = rel.tabela_alvo || "?";
            const colAlvo = rel.coluna_alvo || "?";

            if (rel.tipo === "muitos_para_muitos") {
                return `${minhaTabela}.id ↔ ${tabAlvo}.id: muitos para muitos (tabela de ligação automática)`;
            }
            if (rel.tipo === "um_para_um") {
                return `${minhaTabela}.${colLocal} → ${tabAlvo}.${colAlvo}: um para um`;
            }
            return `${minhaTabela}.${colLocal} → ${tabAlvo}.${colAlvo}: um para muitos (uma ${tabAlvo} tem muitos ${pluralSimples(minhaTabela)})`;
        },

        atualizarRelacionamentosUI: function (ativoBruto) {
            const ativo = ativoBruto !== undefined
                ? Boolean(ativoBruto)
                : (this.getFieldValue("TEM_RELACIONAMENTOS") === "TRUE");

            const cabecalho = this.getInput("RELACIONAMENTOS_CABECALHO");
            if (cabecalho && typeof cabecalho.setVisible === "function") {
                cabecalho.setVisible(ativo);
            }

            const eventosDisponiveis = Blockly.Events && typeof Blockly.Events.disable === "function";
            this.atualizandoRelacionamentosUI = true;
            if (eventosDisponiveis) Blockly.Events.disable();
            try {
                (this.inputList || [])
                    .filter((entrada) => entrada.name.startsWith("REL_CARD_") || entrada.name.startsWith("RELACIONADOS_"))
                    .map((entrada) => entrada.name)
                    .forEach((nome) => this.removeInput(nome, true));

                const colunasLocais = lerColunasTabelaDoWorkspace(this.workspace);
                const nomesLocais = colunasLocais.map((c) => c.nome).filter(Boolean);
                const outrasTabelas = obterOutrasTabelasInfo();

                if (ativo) {
                    (this.relacionamentos || []).forEach((rel, idx) => {
                        const ehM2M = rel.tipo === "muitos_para_muitos";
                        if (ehM2M) {
                            rel.coluna_local = "id";
                            rel.coluna_alvo = "id";
                        }

                        const opcoesLocal = nomesLocais.map((n) => [n, n]);
                        if (rel.coluna_local && !nomesLocais.includes(rel.coluna_local)) {
                            opcoesLocal.unshift([`${rel.coluna_local} (não existe)`, rel.coluna_local]);
                        }
                        if (!rel.coluna_local) {
                            opcoesLocal.unshift(["(escolha ou crie)", ""]);
                        } else if (opcoesLocal.length === 0) {
                            opcoesLocal.push(["(sem colunas)", ""]);
                        }

                        const opcoesTabela = outrasTabelas.map((t) => [t.nomeTabela, t.nomeTabela]);
                        if (rel.tabela_alvo && !outrasTabelas.some((t) => t.nomeTabela === rel.tabela_alvo)) {
                            opcoesTabela.unshift([rel.tabela_alvo, rel.tabela_alvo]);
                        }
                        if (opcoesTabela.length === 0) {
                            opcoesTabela.push(["(nenhuma outra tabela)", ""]);
                        }

                        const infoAlvo = outrasTabelas.find((t) => t.nomeTabela === rel.tabela_alvo);
                        const colsAlvo = infoAlvo ? infoAlvo.colunas.map((c) => c.nome).filter(Boolean) : [];
                        const opcoesAlvo = colsAlvo.map((n) => [n, n]);
                        if (rel.coluna_alvo && !colsAlvo.includes(rel.coluna_alvo)) {
                            opcoesAlvo.unshift([rel.coluna_alvo, rel.coluna_alvo]);
                        }
                        if (opcoesAlvo.length === 0) {
                            opcoesAlvo.push(["id", "id"]);
                        }

                        const atualizarCampoRelacaoNoEstado = (campo, val, precisaReconstruir) => {
                            if (this.atualizandoRelacionamentosUI) return;
                            const estado = obterRelacionamentosDoEstadoAtivo();
                            const lista = estado.lista.slice();
                            const atual = lista[idx] ? { ...lista[idx] } : { ...rel };
                            atual[campo] = val;

                            if (campo === "tabela_alvo") {
                                const novaInfo = obterOutrasTabelasInfo().find((t) => t.nomeTabela === val);
                                if (novaInfo && novaInfo.colunas.length > 0 && !novaInfo.colunas.some((c) => c.nome === atual.coluna_alvo)) {
                                    atual.coluna_alvo = novaInfo.colunas.some((c) => c.nome === "id") ? "id" : novaInfo.colunas[0].nome;
                                }
                            }
                            if (campo === "tipo" && val === "muitos_para_muitos") {
                                atual.coluna_local = "id";
                                atual.coluna_alvo = "id";
                            }

                            lista[idx] = atual;
                            this.relacionamentos = lista;
                            salvarRelacionamentosNoEstadoAtivo(estado.ativo, lista);

                            if ((campo === "coluna_local" && atual.tipo === "um_para_um") || (campo === "tipo" && val === "um_para_um" && atual.coluna_local)) {
                                window.setTimeout(() => this.garantirUnicoEmColunaLocal(atual.coluna_local, true), 0);
                            }

                            window.setTimeout(() => {
                                if (precisaReconstruir) {
                                    this.atualizarRelacionamentosUI(estado.ativo);
                                } else {
                                    this.atualizarResumoCard(idx);
                                }
                            }, 0);
                        };

                        const campoLocal = new Blockly.FieldDropdown(() => opcoesLocal, (val) => {
                            atualizarCampoRelacaoNoEstado("coluna_local", val, true);
                            return val;
                        });
                        const campoTabela = new Blockly.FieldDropdown(() => opcoesTabela, (val) => {
                            atualizarCampoRelacaoNoEstado("tabela_alvo", val, true);
                            return val;
                        });
                        const campoAlvo = new Blockly.FieldDropdown(() => opcoesAlvo, (val) => {
                            atualizarCampoRelacaoNoEstado("coluna_alvo", val, false);
                            return val;
                        });
                        const campoTipo = new Blockly.FieldDropdown(TIPOS_RELACIONAMENTO_OPCOES, (val) => {
                            atualizarCampoRelacaoNoEstado("tipo", val, true);
                            return val;
                        });

                        this.appendDummyInput(`REL_CARD_CAMPOS_${idx}`)
                            .appendField(campoLocal, `REL_COL_LOCAL_${idx}`)
                            .appendField(campoTabela, `REL_TAB_ALVO_${idx}`)
                            .appendField(campoAlvo, `REL_COL_ALVO_${idx}`)
                            .appendField(campoTipo, `REL_TIPO_${idx}`)
                            .appendField(criarCampoBotao("✕", "blockly-param-chip-remove", (bloco) => {
                                bloco.removerRelacionamento(idx);
                            }), `REL_REM_${idx}`);

                        atualizarValorCampoSeguro(campoLocal, rel.coluna_local || "", `REL_COL_LOCAL_${idx}`);
                        atualizarValorCampoSeguro(campoTabela, rel.tabela_alvo || "", `REL_TAB_ALVO_${idx}`);
                        atualizarValorCampoSeguro(campoAlvo, rel.coluna_alvo || "", `REL_COL_ALVO_${idx}`);
                        atualizarValorCampoSeguro(campoTipo, rel.tipo || "um_para_muitos", `REL_TIPO_${idx}`);

                        const precisaBotaoCriarFk = !ehM2M
                            && rel.tabela_alvo
                            && (!rel.coluna_local || !nomesLocais.includes(rel.coluna_local));
                        if (precisaBotaoCriarFk) {
                            this.appendDummyInput(`REL_CARD_CRIAR_${idx}`)
                                .appendField(criarCampoBotao(`criar coluna ${rel.tabela_alvo}_id`, "blockly-create-fk-btn", (bloco) => {
                                    bloco.criarColunaFkParaRelacionamento(idx);
                                }), `REL_BTN_FK_${idx}`);
                        }

                        this.appendDummyInput(`REL_CARD_RESUMO_${idx}`)
                            .appendField(new Blockly.FieldLabel(this.formatarResumoRelacao(rel)), `REL_RESUMO_${idx}`);
                    });
                }

                // Seção "Relacionados" (lado inverso derivado do estado de todos os personagens).
                const entrantes = obterRelacionamentosEntrantes();
                this.relacionadosCache = entrantes;
                if (entrantes.length > 0) {
                    const tituloRel = this.appendDummyInput("RELACIONADOS_CABECALHO")
                        .appendField("Relacionados");
                    entrantes.forEach((ent, idx) => {
                        const detalhe = ent.tipo === "muitos_para_muitos"
                            ? `${ent.tabelaOrigem} (muitos para muitos)`
                            : ent.tipo === "um_para_um"
                                ? `${ent.tabelaOrigem} (um para um, via ${ent.colunaLocal})`
                                : `${ent.tabelaOrigem} (muitos, via ${ent.colunaLocal})`;
                        this.appendDummyInput(`RELACIONADOS_ITEM_${idx}`)
                            .appendField(new Blockly.FieldLabel(detalhe), `RELACIONADO_LBL_${idx}`);
                    });
                    void tituloRel;
                }
            } finally {
                if (eventosDisponiveis) Blockly.Events.enable();
                this.atualizandoRelacionamentosUI = false;
            }

            if (this.getSvgRoot && this.getSvgRoot() && typeof this.render === "function") this.render();
        },

        atualizarResumoCard: function (idx) {
            const rel = this.relacionamentos[idx];
            const campo = this.getField(`REL_RESUMO_${idx}`);
            if (rel && campo) {
                const texto = this.formatarResumoRelacao(rel);
                if (campo.getValue() !== texto) campo.setValue(texto);
            }
        },

        onchange: function (evento) {
            if (!this.workspace || this.isInFlyout || !evento || evento.isUiEvent) return;
            if (evento.type === Blockly.Events.BLOCK_CHANGE && evento.name && String(evento.name).startsWith("REL_")) {
                return;
            }
            const entrantes = obterRelacionamentosEntrantes();
            const mudouEntrantes = JSON.stringify(entrantes) !== JSON.stringify(this.relacionadosCache || []);
            if (mudouEntrantes || evento.type === Blockly.Events.BLOCK_DELETE) {
                window.setTimeout(() => this.atualizarRelacionamentosUI(), 0);
            }
        }
    };

    function criarCampoPadraoTexto(bloco, tipoInput, placeholder) {
        const campo = new Blockly.FieldTextInput("", (novoValor) => {
            bloco.atualizarIndicadores(undefined, undefined, novoValor, undefined);
            return novoValor;
        });
        const abrirEditorOriginal = campo.showEditor_.bind(campo);
        campo.showEditor_ = function (...args) {
            const resultado = abrirEditorOriginal(...args);
            if (this.htmlInput_) {
                const tipoAtual = typeof tipoInput === "function" ? tipoInput() : tipoInput;
                this.htmlInput_.type = tipoAtual;
                if (tipoAtual === "number") {
                    this.htmlInput_.step = bloco.getFieldValue("TIPO") === "inteiro" ? "1" : "any";
                }
                if (placeholder) {
                    this.htmlInput_.placeholder = placeholder;
                }
            }
            return resultado;
        };
        return campo;
    }

    function criarCampoTamanhoMaximo(bloco) {
        const campo = new Blockly.FieldTextInput("", (novoValor) => {
            bloco.atualizarIndicadores(undefined, undefined, undefined, novoValor);
            return novoValor;
        });
        const abrirEditorOriginal = campo.showEditor_.bind(campo);
        campo.showEditor_ = function (...args) {
            const resultado = abrirEditorOriginal(...args);
            if (this.htmlInput_) {
                this.htmlInput_.type = "number";
                this.htmlInput_.min = "1";
                this.htmlInput_.step = "1";
                this.htmlInput_.placeholder = "sem limite";
            }
            return resultado;
        };
        return campo;
    }

    Blockly.Blocks.entity_column = {
        init: function () {
            this.opcoesExpandidas = false;
            this.padraoBooleanoDefinido = false;

            this.appendDummyInput()
                .appendField("Coluna")
                .appendField("nome")
                .appendField(new Blockly.FieldTextInput(""), "NOME")
                .appendField("tipo")
                .appendField(new Blockly.FieldDropdown([
                    ["texto", "texto"],
                    ["inteiro", "inteiro"],
                    ["decimal", "decimal"],
                    ["booleano", "booleano"],
                    ["data", "data"],
                    ["data e hora", "data_hora"]
                ], (novoTipo) => {
                    this.atualizarCamposPorTipo(novoTipo);
                    this.atualizarIndicadores(undefined, undefined, undefined, undefined, novoTipo);
                    return novoTipo;
                }), "TIPO")
                .appendField(new Blockly.FieldLabel(""), "INDICADORES")
                .appendField(criarCampoBotao("▸", "blockly-errors-toggle", (bloco) => {
                    bloco.opcoesExpandidas = !bloco.opcoesExpandidas;
                    bloco.atualizarOpcoesVisuais();
                }), "OPCOES_TOGGLE");

            this.appendDummyInput("OPCOES_COLUNA")
                .appendField(new Blockly.FieldCheckbox("FALSE", (novoValor) => {
                    this.atualizarIndicadores(novoValor === true || novoValor === "TRUE", undefined);
                    return novoValor;
                }), "OBRIGATORIO")
                .appendField("obrigatório")
                .appendField(new Blockly.FieldCheckbox("FALSE", (novoValor) => {
                    this.atualizarIndicadores(undefined, novoValor === true || novoValor === "TRUE");
                    return novoValor;
                }), "UNICO")
                .appendField("único");

            this.appendDummyInput("OPCOES_PADRAO_TEXTO")
                .appendField("valor padrão")
                .appendField(criarCampoPadraoTexto(this, () => {
                    const tipo = this.getFieldValue("TIPO");
                    if (tipo === "inteiro" || tipo === "decimal") return "number";
                    if (tipo === "data") return "date";
                    if (tipo === "data_hora") return "datetime-local";
                    return "text";
                }, "sem padrão"), "VALOR_PADRAO");

            this.appendDummyInput("OPCOES_PADRAO_BOOL")
                .appendField("valor padrão")
                .appendField(new Blockly.FieldCheckbox("FALSE", (novoValor) => {
                    this.padraoBooleanoDefinido = true;
                    this.atualizarIndicadores(undefined, undefined, novoValor === true || novoValor === "TRUE");
                    return novoValor;
                }), "VALOR_PADRAO_BOOL")
                .appendField("verdadeiro")
                .appendField(criarCampoBotao("sem padrão", "blockly-param-chip-remove", (bloco) => {
                    bloco.padraoBooleanoDefinido = false;
                    bloco.setFieldValue("FALSE", "VALOR_PADRAO_BOOL");
                    bloco.atualizarIndicadores();
                }), "LIMPAR_PADRAO_BOOL");

            this.appendDummyInput("OPCOES_TAMANHO")
                .appendField("tamanho máximo")
                .appendField(criarCampoTamanhoMaximo(this), "TAMANHO_MAXIMO");

            this.setPreviousStatement(true, "COLUMN");
            this.setNextStatement(true, "COLUMN");
            this.setColour(CORES.tabela);
            this.setTooltip("Define uma coluna da tabela. O campo id/inteiro é criado automaticamente como chave primária.");
            this.atualizarOpcoesVisuais();
            this.atualizarIndicadores();
        },

        saveExtraState: function () {
            return {
                padraoBooleanoDefinido: Boolean(this.padraoBooleanoDefinido),
                ehFkAutomatica: Boolean(this.ehFkAutomatica)
            };
        },

        loadExtraState: function (estado) {
            this.padraoBooleanoDefinido = Boolean(estado && estado.padraoBooleanoDefinido);
            this.ehFkAutomatica = Boolean(estado && estado.ehFkAutomatica);
            this.atualizarOpcoesVisuais();
            this.atualizarIndicadores();
        },

        atualizarCamposPorTipo: function (tipoBruto) {
            const tipo = tipoBruto !== undefined ? tipoBruto : this.getFieldValue("TIPO");
            const expandido = Boolean(this.opcoesExpandidas);
            const ehBool = tipo === "booleano";
            const ehTexto = tipo === "texto";

            const inPadraoTexto = this.getInput("OPCOES_PADRAO_TEXTO");
            const inPadraoBool = this.getInput("OPCOES_PADRAO_BOOL");
            const inTamanho = this.getInput("OPCOES_TAMANHO");

            if (inPadraoTexto && typeof inPadraoTexto.setVisible === "function") {
                inPadraoTexto.setVisible(expandido && !ehBool);
            }
            if (inPadraoBool && typeof inPadraoBool.setVisible === "function") {
                inPadraoBool.setVisible(expandido && ehBool);
            }
            if (inTamanho && typeof inTamanho.setVisible === "function") {
                const temTamanhoPreenchido = String(this.getFieldValue("TAMANHO_MAXIMO") || "").trim() !== "";
                inTamanho.setVisible(expandido && (ehTexto || temTamanhoPreenchido));
            }
        },

        atualizarOpcoesVisuais: function () {
            const entrada = this.getInput("OPCOES_COLUNA");
            const toggle = this.getField("OPCOES_TOGGLE");
            if (toggle) {
                const seta = this.opcoesExpandidas ? "▾" : "▸";
                if (toggle.getValue() !== seta) toggle.setValue(seta);
            }
            if (entrada && typeof entrada.setVisible === "function") {
                entrada.setVisible(Boolean(this.opcoesExpandidas));
            }
            this.atualizarCamposPorTipo();
            if (this.getSvgRoot && this.getSvgRoot() && typeof this.render === "function") this.render();
        },

        obterValorPadraoBruto: function (tipoBruto, padraoBruto) {
            const tipo = tipoBruto !== undefined ? tipoBruto : this.getFieldValue("TIPO");
            if (tipo === "booleano") {
                if (!this.padraoBooleanoDefinido) return null;
                return padraoBruto !== undefined
                    ? Boolean(padraoBruto)
                    : this.getFieldValue("VALOR_PADRAO_BOOL") === "TRUE";
            }
            const texto = padraoBruto !== undefined
                ? String(padraoBruto || "")
                : String(this.getFieldValue("VALOR_PADRAO") || "");
            return texto.trim() === "" ? null : texto.trim();
        },

        atualizarIndicadores: function (obrigBruto, unicoBruto, padraoBruto, tamanhoBruto, tipoBruto) {
            const campo = this.getField("INDICADORES");
            if (!campo) return;
            const tipo = tipoBruto !== undefined ? tipoBruto : this.getFieldValue("TIPO");
            const obrig = obrigBruto !== undefined ? Boolean(obrigBruto) : this.getFieldValue("OBRIGATORIO") === "TRUE";
            const unico = unicoBruto !== undefined ? Boolean(unicoBruto) : this.getFieldValue("UNICO") === "TRUE";
            const padrao = this.obterValorPadraoBruto(tipo, padraoBruto);
            const tamanho = tamanhoBruto !== undefined
                ? String(tamanhoBruto || "").trim()
                : String(this.getFieldValue("TAMANHO_MAXIMO") || "").trim();

            const tags = [];
            if (obrig) tags.push("obrigatório");
            if (unico) tags.push("único");
            if (tipo === "texto" && tamanho) tags.push(`máx ${tamanho}`);
            if (padrao !== null) {
                const rotuloPadrao = tipo === "booleano" ? (padrao ? "verdadeiro" : "falso") : String(padrao);
                tags.push(`padrão: ${rotuloPadrao}`);
            }

            if (this.ehFkAutomatica) {
                tags.push("automática");
            }

            if (this.ehExclusaoLogicaUsada) {
                tags.push("exclusão lógica");
            }

            const texto = tags.length > 0 ? `[${tags.join(" · ")}]` : "";
            if (campo.getValue() !== texto) campo.setValue(texto);
            if (typeof campo.setVisible === "function") campo.setVisible(tags.length > 0);
        },

        onchange: function (evento) {
            if (!this.workspace || this.isInFlyout || !evento || evento.isUiEvent) return;
            this.atualizarOpcoesVisuais();
            this.atualizarIndicadores();
        }
    };

    // Colunas automáticas criadas pelas opções "datas automáticas" e "exclusão lógica" da Tabela.
    Blockly.Blocks.auto_column = {
        init: function () {
            this.origemAuto = "datas_automaticas";
            this.nomeAuto = "criado_em";
            this.tipoAuto = "data_hora";
            this.padraoAuto = null;

            this.appendDummyInput("AUTO_INPUT")
                .appendField("Coluna", "ROTULO_COLUNA")
                .appendField("criado_em", "NOME_AUTO")
                .appendField("data e hora", "TIPO_AUTO")
                .appendField("[automático]", "ETIQUETA_AUTO");

            this.setPreviousStatement(true, "COLUMN");
            this.setNextStatement(true, "COLUMN");
            this.setColour(CORES.tabela);
            this.setTooltip("Coluna automática gerenciada pela Tabela.");
            this.setDeletable(false);
            this.setMovable(false);
            this.contextMenu = false;
        },

        configurarAuto: function ({ origem, nome, tipo, padrao = null }) {
            this.origemAuto = origem;
            this.nomeAuto = nome;
            this.tipoAuto = tipo;
            this.padraoAuto = padrao;
            const rotuloTipo = tipo === "data_hora" ? "data e hora" : tipo === "booleano" ? "booleano" : tipo;
            const tags = ["automático"];
            if (padrao === true) tags.push("padrão: verdadeiro");
            if (this.getField("NOME_AUTO")) this.setFieldValue(nome, "NOME_AUTO");
            if (this.getField("TIPO_AUTO")) this.setFieldValue(rotuloTipo, "TIPO_AUTO");
            if (this.getField("ETIQUETA_AUTO")) this.setFieldValue(`[${tags.join(" · ")}]`, "ETIQUETA_AUTO");
        },

        saveExtraState: function () {
            return {
                origemAuto: this.origemAuto,
                nomeAuto: this.nomeAuto,
                tipoAuto: this.tipoAuto,
                padraoAuto: this.padraoAuto
            };
        },

        loadExtraState: function (estado) {
            if (estado && estado.nomeAuto) {
                this.configurarAuto({
                    origem: estado.origemAuto || "datas_automaticas",
                    nome: estado.nomeAuto,
                    tipo: estado.tipoAuto || "data_hora",
                    padrao: estado.padraoAuto !== undefined ? estado.padraoAuto : null
                });
            }
        }
    };

    // Toda Tabela recebe automaticamente este bloco fixo como chave primária.
    // Ele não aparece na paleta e não pode ser removido nem reposicionado pelo usuário.
    Blockly.Blocks.primary_key_column = {
        init: function () {
            const checkObrig = new Blockly.FieldCheckbox("TRUE");
            const checkUnico = new Blockly.FieldCheckbox("TRUE");
            if (typeof checkObrig.setEnabled === "function") checkObrig.setEnabled(false);
            if (typeof checkUnico.setEnabled === "function") checkUnico.setEnabled(false);

            this.appendDummyInput()
                .appendField("Coluna id")
                .appendField("inteiro")
                .appendField("(chave primária)")
                .appendField(checkObrig, "OBRIGATORIO")
                .appendField("obrigatório")
                .appendField(checkUnico, "UNICO")
                .appendField("único");

            this.setPreviousStatement(true, "COLUMN");
            this.setNextStatement(true, "COLUMN");
            this.setColour(CORES.tabela);
            this.setTooltip("chave primária automática");
            this.setDeletable(false);
            this.setMovable(false);
            this.contextMenu = false;
        }
    };

    function normalizarPrefixo(valor) {
        const limpo = String(valor || "")
            .replace(/\s+/g, "")
            .replace(/^\/+/, "")
            .replace(/\/+$/, "");
        return limpo ? `/${limpo}` : "/";
    }

    function obterPrefixoDoWorkspace(workspace) {
        if (!workspace || typeof workspace.getAllBlocks !== "function") return null;
        const raiz = workspace.getAllBlocks(false)
            .find((bloco) => bloco.type === "character_root" && !bloco.getParent());
        const blocoPrefixo = raiz && typeof raiz.getInputTargetBlock === "function"
            ? raiz.getInputTargetBlock("PREFIXO")
            : null;
        if (!blocoPrefixo || blocoPrefixo.type !== "route_prefix") return null;
        return normalizarPrefixo(blocoPrefixo.getFieldValue("PREFIXO"));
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

    function encerrarGestoAtual(workspace) {
        if (!workspace) return;
        if (typeof workspace.cancelCurrentGesture === "function") {
            workspace.cancelCurrentGesture();
        }
        if (workspace.currentGesture_ && typeof workspace.currentGesture_.cancel === "function") {
            workspace.currentGesture_.cancel();
        }
    }

    function criarCampoBotao(texto, classeCss, aoClicar) {
        const campo = new Blockly.FieldLabel(texto);
        campo.EDITABLE = true;
        campo.SERIALIZABLE = false;
        campo.showEditor_ = function () {
            const bloco = this.getSourceBlock();
            const workspace = bloco ? bloco.workspace : null;
            encerrarGestoAtual(workspace);
            window.setTimeout(() => {
                encerrarGestoAtual(workspace);
                if (typeof aoClicar === "function") {
                    aoClicar(bloco, this);
                }
            }, 0);
        };
        const initViewOriginal = campo.initView ? campo.initView.bind(campo) : null;
        campo.initView = function () {
            if (initViewOriginal) initViewOriginal();
            const svg = typeof this.getSvgRoot === "function" ? this.getSvgRoot() : null;
            if (!svg) return;
            if (svg.classList && classeCss) {
                svg.classList.add(classeCss);
            }
            if (!svg.dataset.btnEventosLigados) {
                svg.dataset.btnEventosLigados = "1";
                const bloquearArraste = (ev) => {
                    if (ev && typeof ev.stopPropagation === "function") {
                        ev.stopPropagation();
                    }
                };
                svg.addEventListener("pointerdown", bloquearArraste);
                svg.addEventListener("mousedown", bloquearArraste);
                svg.addEventListener("touchstart", bloquearArraste, { passive: true });
                svg.addEventListener("click", (ev) => {
                    ev.stopPropagation();
                    ev.preventDefault();
                    const bloco = this.getSourceBlock();
                    const workspace = bloco ? bloco.workspace : null;
                    encerrarGestoAtual(workspace);
                    window.setTimeout(() => {
                        encerrarGestoAtual(workspace);
                        if (typeof aoClicar === "function") {
                            aoClicar(bloco, this);
                        }
                    }, 0);
                });
            }
        };
        return campo;
    }

    function criarCampoPrefixo(valorInicial) {
        const campo = new Blockly.FieldTextInput(normalizarPrefixo(valorInicial));
        const onFinishOriginal = typeof campo.onFinishEditing_ === "function"
            ? campo.onFinishEditing_.bind(campo)
            : null;
        campo.onFinishEditing_ = function (valor) {
            const normalizado = normalizarPrefixo(valor);
            if (onFinishOriginal) return onFinishOriginal(normalizado);
            return normalizado;
        };
        return campo;
    }

    let popoverParametroAtual = null;

    function fecharPopoverParametro() {
        if (popoverParametroAtual) {
            popoverParametroAtual.remove();
            popoverParametroAtual = null;
        }
    }

    function abrirPopoverParametro(blocoRota, campoAnchor, opcoes = {}) {
        fecharPopoverParametro();
        if (!blocoRota || !blocoRota.workspace) return;

        const colunas = lerColunasTabelaDoWorkspace(blocoRota.workspace);
        const nomesColunas = colunas.map((c) => String(c.nome || "")).filter(Boolean);
        const modoEdicao = Boolean(opcoes.nomeAtual);
        const nomeInicial = opcoes.nomeAtual || (nomesColunas[0] || "");
        const ehColunaExistente = nomesColunas.includes(nomeInicial);
        const tipoInicial = opcoes.tipoAtual
            || (ehColunaExistente ? colunas.find((c) => c.nome === nomeInicial).tipo : "inteiro")
            || "inteiro";

        const popover = document.createElement("div");
        popover.className = "param-popover";

        const titulo = document.createElement("h3");
        titulo.className = "param-popover-title";
        titulo.textContent = modoEdicao ? "Editar parâmetro da URL" : "Adicionar parâmetro à URL";

        const wrapNome = document.createElement("div");
        wrapNome.className = "param-popover-field";
        const labelNome = document.createElement("label");
        labelNome.textContent = "Nome do parâmetro";
        const selectNome = document.createElement("select");
        nomesColunas.forEach((nomeCol) => {
            const opt = document.createElement("option");
            opt.value = nomeCol;
            opt.textContent = nomeCol;
            selectNome.appendChild(opt);
        });
        const optOutro = document.createElement("option");
        optOutro.value = "__outro__";
        optOutro.textContent = "outro nome...";
        selectNome.appendChild(optOutro);
        selectNome.value = ehColunaExistente ? nomeInicial : "__outro__";

        const inputNomeLivre = document.createElement("input");
        inputNomeLivre.type = "text";
        inputNomeLivre.placeholder = "ex.: id ou usuario_id";
        inputNomeLivre.value = ehColunaExistente ? "" : nomeInicial;
        inputNomeLivre.style.display = selectNome.value === "__outro__" ? "block" : "none";
        wrapNome.append(labelNome, selectNome, inputNomeLivre);

        const wrapTipo = document.createElement("div");
        wrapTipo.className = "param-popover-field";
        const labelTipo = document.createElement("label");
        labelTipo.textContent = "Tipo";
        const selectTipo = document.createElement("select");
        ["texto", "inteiro", "decimal", "booleano", "data", "data_hora"].forEach((t) => {
            const opt = document.createElement("option");
            opt.value = t;
            opt.textContent = t;
            selectTipo.appendChild(opt);
        });
        selectTipo.value = tipoInicial;
        wrapTipo.append(labelTipo, selectTipo);

        const avisoColuna = document.createElement("div");
        avisoColuna.className = "param-popover-warning";
        avisoColuna.textContent = "não existe coluna com este nome na Tabela";
        avisoColuna.style.display = "none";

        const erroMsg = document.createElement("div");
        erroMsg.className = "param-popover-error";
        erroMsg.style.display = "none";

        function obterNomeEscolhido() {
            return (selectNome.value === "__outro__" ? inputNomeLivre.value : selectNome.value).trim();
        }

        function atualizarAvisos() {
            const nome = obterNomeEscolhido();
            const existe = nomesColunas.includes(nome);
            avisoColuna.style.display = nome && !existe ? "block" : "none";
            erroMsg.style.display = "none";
        }

        selectNome.addEventListener("change", () => {
            const ehOutro = selectNome.value === "__outro__";
            inputNomeLivre.style.display = ehOutro ? "block" : "none";
            if (!ehOutro) {
                const col = colunas.find((c) => c.nome === selectNome.value);
                if (col && col.tipo) selectTipo.value = col.tipo;
            }
            atualizarAvisos();
        });
        inputNomeLivre.addEventListener("input", atualizarAvisos);
        atualizarAvisos();

        const acoes = document.createElement("div");
        acoes.className = "param-popover-actions";
        const btnCancelar = document.createElement("button");
        btnCancelar.type = "button";
        btnCancelar.className = "button button-secondary";
        btnCancelar.textContent = "Cancelar";
        const btnConfirmar = document.createElement("button");
        btnConfirmar.type = "button";
        btnConfirmar.className = "button button-primary";
        btnConfirmar.textContent = modoEdicao ? "Salvar" : "Adicionar";

        btnCancelar.addEventListener("click", fecharPopoverParametro);
        btnConfirmar.addEventListener("click", () => {
            const nome = obterNomeEscolhido();
            if (!/^[a-z][a-z0-9_]*$/.test(nome)) {
                erroMsg.textContent = "Use letras minúsculas, números e underline, começando com letra.";
                erroMsg.style.display = "block";
                return;
            }
            const tipo = selectTipo.value || "texto";
            const existentes = extrairParametrosCaminho(blocoRota.getFieldValue("CAMINHO"));
            if (existentes.includes(nome) && nome !== opcoes.nomeAtual) {
                erroMsg.textContent = `O parâmetro "${nome}" já existe neste caminho.`;
                erroMsg.style.display = "block";
                return;
            }
            if (modoEdicao && typeof blocoRota.atualizarParametroExistente === "function") {
                blocoRota.atualizarParametroExistente(opcoes.nomeAtual, nome, tipo);
            } else if (typeof blocoRota.adicionarParametroAoCaminho === "function") {
                blocoRota.adicionarParametroAoCaminho(nome, tipo);
            }
            fecharPopoverParametro();
        });

        acoes.append(btnCancelar, btnConfirmar);
        popover.append(titulo, wrapNome, wrapTipo, avisoColuna, erroMsg, acoes);
        document.body.appendChild(popover);
        popoverParametroAtual = popover;

        const svg = campoAnchor && typeof campoAnchor.getSvgRoot === "function" ? campoAnchor.getSvgRoot() : null;
        const rect = svg ? svg.getBoundingClientRect() : { left: 260, bottom: 200 };
        const left = Math.min(Math.max(12, rect.left), window.innerWidth - 285);
        const top = Math.min(rect.bottom + 6, window.innerHeight - 260);
        popover.style.left = `${left}px`;
        popover.style.top = `${top}px`;

        const fecharAoClicarFora = (ev) => {
            if (popoverParametroAtual && !popoverParametroAtual.contains(ev.target)) {
                fecharPopoverParametro();
                document.removeEventListener("mousedown", fecharAoClicarFora, true);
            }
        };
        window.setTimeout(() => document.addEventListener("mousedown", fecharAoClicarFora, true), 0);
    }

    Blockly.Blocks.route_prefix = {
        init: function () {
            let nomeInicial = "personagem";
            if (window.FastAPIBlocks && typeof window.FastAPIBlocks.getActiveCharacterName === "function") {
                nomeInicial = window.FastAPIBlocks.getActiveCharacterName().toLowerCase();
            }

            this.appendDummyInput()
                .appendField("Prefixo")
                .appendField(criarCampoPrefixo(`/${nomeInicial}`), "PREFIXO");

            this.setPreviousStatement(true, "ROUTE_PREFIX");
            // Sem conexão seguinte: cada personagem aceita somente um Prefixo.
            this.setColour(CORES.rota);
            this.setTooltip("Define o prefixo comum de todas as rotas deste personagem (ex.: /alunos).");
        },

        onchange: function (evento) {
            if (!this.workspace || this.isInFlyout || !evento || evento.isUiEvent) return;
            this.workspace.getAllBlocks(false)
                .filter((b) => b.type === "api_route" && typeof b.atualizarUrlFinal === "function")
                .forEach((rota) => rota.atualizarUrlFinal());
        }
    };

    function criarCampoMensagemErro(valorInicial, placeholder, aoMudar) {
        const campo = new Blockly.FieldTextInput(valorInicial || "", (novoValor) => {
            if (typeof aoMudar === "function") aoMudar(novoValor);
            return novoValor;
        });
        campo.getText = function () {
            const valor = String(this.getValue() || "").trim();
            return valor || placeholder;
        };
        const initViewOriginal = campo.initView ? campo.initView.bind(campo) : null;
        campo.initView = function () {
            if (initViewOriginal) initViewOriginal();
            const svg = typeof this.getSvgRoot === "function" ? this.getSvgRoot() : null;
            if (svg && svg.classList) {
                const vazio = !String(this.getValue() || "").trim();
                svg.classList.toggle("error-placeholder-field", vazio);
            }
        };
        const renderOriginal = campo.render_ ? campo.render_.bind(campo) : null;
        if (renderOriginal) {
            campo.render_ = function (...args) {
                renderOriginal(...args);
                const svg = typeof this.getSvgRoot === "function" ? this.getSvgRoot() : null;
                if (svg && svg.classList) {
                    const vazio = !String(this.getValue() || "").trim();
                    svg.classList.toggle("error-placeholder-field", vazio);
                }
            };
        }
        const abrirEditorOriginal = campo.showEditor_.bind(campo);
        campo.showEditor_ = function (...args) {
            const resultado = abrirEditorOriginal(...args);
            if (this.htmlInput_) {
                this.htmlInput_.placeholder = placeholder;
            }
            return resultado;
        };
        return campo;
    }

    Blockly.Blocks.api_route = {
        init: function () {
            this.tiposParametros = new Map();
            this.mensagensErros = {};
            this.errosExpandidos = false;
            this.errosRenderizadosChave = "";

            const campoCaminho = new Blockly.FieldTextInput("todos", (novoCaminho) => {
                let ajustado = String(novoCaminho || "");
                if (obterPrefixoDoWorkspace(this.workspace) !== null) {
                    ajustado = ajustado.replace(/^\/+/, "");
                }
                this.atualizarUrlFinal(ajustado);
                this.atualizarParametrosUrl(ajustado);
                this.notificarFuncaoFilha(ajustado);
                return ajustado;
            });
            const onFinishCaminho = typeof campoCaminho.onFinishEditing_ === "function"
                ? campoCaminho.onFinishEditing_.bind(campoCaminho)
                : null;
            campoCaminho.onFinishEditing_ = (valor) => {
                let limpo = String(valor || "");
                if (obterPrefixoDoWorkspace(this.workspace) !== null) {
                    limpo = limpo.replace(/^\/+/, "");
                }
                // Converte {nome} digitado manualmente em chip e remove duplicatas ao sair do campo.
                const vistos = new Set();
                limpo = limpo.replace(/\{([a-zA-Z_][a-zA-Z0-9_]*)\}/g, (match, nome) => {
                    if (vistos.has(nome)) return "";
                    vistos.add(nome);
                    return `{${nome}}`;
                }).replace(/\/{2,}/g, "/");
                const resultado = onFinishCaminho ? onFinishCaminho(limpo) : limpo;
                this.atualizarChipsParametros(limpo);
                this.atualizarUrlFinal(limpo);
                this.atualizarParametrosUrl(limpo);
                this.notificarFuncaoFilha(limpo);
                return resultado;
            };

            this.appendDummyInput()
                .appendField("Rota")
                .appendField("método")
                .appendField(new Blockly.FieldDropdown([
                    ["GET", "GET"],
                    ["POST", "POST"],
                    ["PUT", "PUT"],
                    ["DELETE", "DELETE"]
                ]), "METODO");

            this.ultimaAcaoResposta = null;

            this.appendDummyInput("RESPOSTA_SUCESSO_INPUT")
                .appendField("resposta de sucesso")
                .appendField(new Blockly.FieldDropdown([
                    ["200 (OK)", "200"],
                    ["201 (criado)", "201"],
                    ["204 (sem conteúdo)", "204"]
                ], (novoCodigo) => {
                    this.atualizarResumoResposta(novoCodigo);
                    return novoCodigo;
                }), "CODIGO_SUCESSO");

            this.appendDummyInput("RESPOSTA_404_INPUT")
                .appendField(new Blockly.FieldCheckbox("TRUE", (novoValor) => {
                    this.atualizarResumoResposta(undefined, novoValor === true || novoValor === "TRUE");
                    return novoValor;
                }), "ERRO_404")
                .appendField("responder 404 se não encontrar");

            this.appendDummyInput("RESUMO_RESPOSTA_INPUT")
                .appendField(new Blockly.FieldLabel("200 OK"), "RESUMO_RESPOSTA_LABEL");

            this.appendDummyInput()
                .appendField("caminho")
                .appendField(campoCaminho, "CAMINHO")
                .appendField(criarCampoBotao("+ Parâmetro", "blockly-param-btn", (bloco, campo) => {
                    abrirPopoverParametro(bloco, campo);
                }), "BTN_ADD_PARAM");

            this.appendDummyInput("CHIPS_PARAMETROS");

            this.appendDummyInput("URL_FINAL_INPUT")
                .appendField(new Blockly.FieldLabel(""), "URL_FINAL_LABEL");

            this.appendDummyInput("PARAMETROS_URL")
                .appendField(new Blockly.FieldLabel(""), "PARAMETROS_URL_LABEL");

            // Entrada e Saída são encaixes irmãos da Função, nesta ordem.
            this.appendStatementInput("ENTRADA")
                .setCheck(["Dto", "SemEntrada"])
                .appendField("Entrada");

            this.appendStatementInput("SAIDA")
                .setCheck(["Dto", "SemSaida"])
                .appendField("Saída");

            this.appendStatementInput("FUNCAO")
                .setCheck("Funcao")
                .appendField("Função");

            this.appendDummyInput("ERROS_CABECALHO")
                .appendField(criarCampoBotao("▸ Erros (1)", "blockly-errors-toggle", (bloco) => {
                    bloco.errosExpandidos = !bloco.errosExpandidos;
                    bloco.atualizarListaErros(true);
                }), "ERROS_TOGGLE");

            this.setPreviousStatement(true, "ROUTE");
            this.setNextStatement(true, "ROUTE");
            this.setColour(CORES.rota);
            this.setTooltip("Define uma rota HTTP, seus DTOs de entrada e saída e a Função executada.");
            this.setInputsInline(false);
            this.atualizarChipsParametros(this.getFieldValue("CAMINHO"));
            this.atualizarUrlFinal(this.getFieldValue("CAMINHO"));
            this.atualizarParametrosUrl(this.getFieldValue("CAMINHO"));
            this.sincronizarRespostaPorAcao();
        },

        saveExtraState: function () {
            const parametros = this.obterParametrosComTipos();
            const mensagens409 = {};
            if (this.mensagensErros) {
                Object.keys(this.mensagensErros).forEach((chave) => {
                    if (chave.startsWith("409:") && this.mensagensErros[chave]) {
                        mensagens409[chave.slice(4)] = String(this.mensagensErros[chave]);
                    }
                });
            }
            return {
                tiposParametros: parametros,
                ultimaAcaoResposta: this.ultimaAcaoResposta,
                errosExpandidos: Boolean(this.errosExpandidos),
                mensagensErros: {
                    404: this.mensagensErros && this.mensagensErros[404] ? String(this.mensagensErros[404]) : "",
                    422: this.mensagensErros && this.mensagensErros[422] ? String(this.mensagensErros[422]) : "",
                    409: mensagens409
                }
            };
        },

        loadExtraState: function (estado) {
            this.tiposParametros = new Map();
            if (estado && Array.isArray(estado.tiposParametros)) {
                estado.tiposParametros.forEach((p) => {
                    if (p && p.nome && p.tipo) {
                        this.tiposParametros.set(String(p.nome), String(p.tipo));
                    }
                });
            }
            this.ultimaAcaoResposta = estado && estado.ultimaAcaoResposta ? String(estado.ultimaAcaoResposta) : null;
            this.errosExpandidos = Boolean(estado && estado.errosExpandidos);
            this.mensagensErros = {};
            if (estado && estado.mensagensErros && typeof estado.mensagensErros === "object") {
                if (estado.mensagensErros[404]) this.mensagensErros[404] = String(estado.mensagensErros[404]);
                if (estado.mensagensErros[422]) this.mensagensErros[422] = String(estado.mensagensErros[422]);
                if (estado.mensagensErros[409] && typeof estado.mensagensErros[409] === "object") {
                    Object.entries(estado.mensagensErros[409]).forEach(([campo, msg]) => {
                        if (campo && msg) this.mensagensErros[`409:${campo}`] = String(msg);
                    });
                }
            }
            const caminho = this.getFieldValue("CAMINHO");
            this.atualizarChipsParametros(caminho);
            this.atualizarUrlFinal(caminho);
            this.atualizarParametrosUrl(caminho);
            this.sincronizarRespostaPorAcao();
        },

        definirTiposParametros: function (lista) {
            this.tiposParametros = new Map();
            (Array.isArray(lista) ? lista : []).forEach((p) => {
                if (p && p.nome && p.tipo) {
                    this.tiposParametros.set(String(p.nome), String(p.tipo));
                }
            });
            const caminho = this.getFieldValue("CAMINHO");
            this.atualizarChipsParametros(caminho);
            this.atualizarUrlFinal(caminho);
            this.atualizarParametrosUrl(caminho);
        },

        obterParametrosComTipos: function (caminhoBruto) {
            const caminho = caminhoBruto !== undefined ? caminhoBruto : this.getFieldValue("CAMINHO");
            const nomes = extrairParametrosCaminho(caminho);
            const colunas = lerColunasTabelaDoWorkspace(this.workspace);
            return nomes.map((nome) => {
                const tipoManual = this.tiposParametros ? this.tiposParametros.get(nome) : null;
                const coluna = colunas.find((c) => String(c.nome || "") === nome);
                return {
                    nome,
                    tipo: tipoManual || (coluna && coluna.tipo) || "texto",
                    temColunaNaTabela: Boolean(coluna && coluna.tipo)
                };
            });
        },

        adicionarParametroAoCaminho: function (nome, tipo) {
            if (!this.tiposParametros) this.tiposParametros = new Map();
            this.tiposParametros.set(nome, tipo);
            let atual = String(this.getFieldValue("CAMINHO") || "").trim();
            if (obterPrefixoDoWorkspace(this.workspace) !== null) {
                atual = atual.replace(/^\/+/, "");
            }
            const novoCaminho = atual ? `${atual.replace(/\/+$/, "")}/{${nome}}` : `{${nome}}`;
            this.setFieldValue(novoCaminho, "CAMINHO");
            this.atualizarChipsParametros(novoCaminho);
            this.atualizarUrlFinal(novoCaminho);
            this.atualizarParametrosUrl(novoCaminho);
            this.notificarFuncaoFilha(novoCaminho);
        },

        atualizarParametroExistente: function (nomeAntigo, nomeNovo, tipoNovo) {
            if (!this.tiposParametros) this.tiposParametros = new Map();
            if (nomeAntigo !== nomeNovo) {
                this.tiposParametros.delete(nomeAntigo);
            }
            this.tiposParametros.set(nomeNovo, tipoNovo);
            const atual = String(this.getFieldValue("CAMINHO") || "");
            const novoCaminho = atual.replace(new RegExp(`\\{${nomeAntigo}\\}`, "g"), `{${nomeNovo}}`);
            this.setFieldValue(novoCaminho, "CAMINHO");
            this.atualizarChipsParametros(novoCaminho);
            this.atualizarUrlFinal(novoCaminho);
            this.atualizarParametrosUrl(novoCaminho);
            this.notificarFuncaoFilha(novoCaminho);
        },

        removerParametroDoCaminho: function (nome) {
            if (this.tiposParametros) this.tiposParametros.delete(nome);
            const atual = String(this.getFieldValue("CAMINHO") || "");
            let novoCaminho = atual
                .replace(new RegExp(`\\{${nome}\\}`, "g"), "")
                .replace(/\/{2,}/g, "/")
                .replace(/\/+$/, "");
            if (obterPrefixoDoWorkspace(this.workspace) !== null) {
                novoCaminho = novoCaminho.replace(/^\/+/, "");
            }
            this.setFieldValue(novoCaminho, "CAMINHO");
            this.atualizarChipsParametros(novoCaminho);
            this.atualizarUrlFinal(novoCaminho);
            this.atualizarParametrosUrl(novoCaminho);
            this.notificarFuncaoFilha(novoCaminho);
        },

        atualizarChipsParametros: function (caminhoBruto) {
            const entrada = this.getInput("CHIPS_PARAMETROS");
            if (!entrada) return;

            const parametros = this.obterParametrosComTipos(caminhoBruto);
            const eventosDisponiveis = Blockly.Events && typeof Blockly.Events.disable === "function";
            if (eventosDisponiveis) Blockly.Events.disable();
            try {
                (entrada.fieldRow || []).slice().forEach((campo) => {
                    if (campo && campo.name) entrada.removeField(campo.name);
                });

                if (parametros.length === 0) {
                    if (typeof entrada.setVisible === "function") entrada.setVisible(false);
                } else {
                    parametros.forEach((param, idx) => {
                        const campoChip = criarCampoBotao(`[${param.nome}: ${param.tipo}]`, "blockly-param-chip", (bloco, campo) => {
                            abrirPopoverParametro(bloco, campo, {
                                nomeAtual: param.nome,
                                tipoAtual: param.tipo
                            });
                        });
                        const campoRemover = criarCampoBotao("✕", "blockly-param-chip-remove", (bloco) => {
                            bloco.removerParametroDoCaminho(param.nome);
                        });
                        entrada
                            .appendField(campoChip, `CHIP_${idx}`)
                            .appendField(campoRemover, `CHIP_REM_${idx}`);
                    });
                    if (typeof entrada.setVisible === "function") entrada.setVisible(true);
                }
            } finally {
                if (eventosDisponiveis) Blockly.Events.enable();
            }
            if (this.getSvgRoot && this.getSvgRoot() && typeof this.render === "function") this.render();
        },

        atualizarUrlFinal: function (caminhoBruto) {
            const campo = this.getField("URL_FINAL_LABEL");
            if (!campo) return;
            const caminho = caminhoBruto !== undefined ? caminhoBruto : this.getFieldValue("CAMINHO");
            const prefixo = obterPrefixoDoWorkspace(this.workspace);
            const urlFinal = montarUrlFinal(prefixo, caminho);
            const texto = `URL final: ${urlFinal}`;
            if (campo.getValue() !== texto) campo.setValue(texto);
        },

        atualizarParametrosUrl: function (caminhoBruto) {
            const entrada = this.getInput("PARAMETROS_URL");
            const campo = this.getField("PARAMETROS_URL_LABEL");
            if (!entrada || !campo) return;

            const parametros = this.obterParametrosComTipos(caminhoBruto);
            const temParametros = parametros.length > 0;

            if (!temParametros) {
                if (campo.getValue() !== "") campo.setValue("");
                if (typeof entrada.setVisible === "function") entrada.setVisible(false);
                const raizCampo = typeof campo.getSvgRoot === "function" ? campo.getSvgRoot() : null;
                if (raizCampo && raizCampo.classList) raizCampo.classList.remove("param-missing-type");
                if (this.getSvgRoot && this.getSvgRoot() && typeof this.render === "function") this.render();
                return;
            }

            let faltaTipo = false;
            const descricoes = parametros.map((param) => {
                if (param.temColunaNaTabela) {
                    return `${param.nome} (da URL, ${param.tipo})`;
                }
                faltaTipo = true;
                return `${param.nome} (não existe coluna com este nome na Tabela)`;
            });

            const prefixo = parametros.length === 1 ? "parâmetro" : "parâmetros";
            const texto = `${prefixo}: ${descricoes.join(", ")}`;
            if (campo.getValue() !== texto) campo.setValue(texto);
            if (typeof entrada.setVisible === "function") entrada.setVisible(true);

            const raizCampo = typeof campo.getSvgRoot === "function" ? campo.getSvgRoot() : null;
            if (raizCampo && raizCampo.classList) {
                raizCampo.classList.toggle("param-missing-type", faltaTipo);
            }
            if (this.getSvgRoot && this.getSvgRoot() && typeof this.render === "function") this.render();
        },

        notificarFuncaoFilha: function (caminhoBruto) {
            const funcao = typeof this.getInputTargetBlock === "function"
                ? this.getInputTargetBlock("FUNCAO")
                : null;
            if (funcao && typeof funcao.atualizarCadeiaCamadas === "function") {
                funcao.atualizarCadeiaCamadas(undefined, caminhoBruto);
            }
        },

        obterAcaoConsulta: function () {
            const funcao = typeof this.getInputTargetBlock === "function"
                ? this.getInputTargetBlock("FUNCAO")
                : null;
            const consulta = funcao && typeof funcao.getInputTargetBlock === "function"
                ? funcao.getInputTargetBlock("CONSULTA")
                : null;
            return consulta && typeof consulta.getFieldValue === "function"
                ? (consulta.getFieldValue("ACAO") || null)
                : null;
        },

        sincronizarRespostaPorAcao: function () {
            const acao = this.obterAcaoConsulta();
            const aceita404 = acao === "buscar_por_id" || acao === "atualizar" || acao === "excluir";
            const entrada404 = this.getInput("RESPOSTA_404_INPUT");
            const campo404 = this.getField("ERRO_404");

            if (acao !== this.ultimaAcaoResposta) {
                if (acao) {
                    const codigoPadrao = acao === "criar" ? "201" : acao === "excluir" ? "204" : "200";
                    if (this.getField("CODIGO_SUCESSO")) {
                        this.setFieldValue(codigoPadrao, "CODIGO_SUCESSO");
                    }
                    if (campo404 && aceita404) {
                        this.setFieldValue("TRUE", "ERRO_404");
                    }
                }
                this.ultimaAcaoResposta = acao;
            }

            if (entrada404 && typeof entrada404.setVisible === "function") {
                entrada404.setVisible(aceita404);
            }
            this.atualizarResumoResposta();
        },

        mensagemPadraoErro: function (codigo, nomeCampo) {
            if (codigo === 404) {
                const nomePersonagem = nomeClassePersonagem(obterNomePersonagemDoWorkspace(this.workspace));
                return `${nomePersonagem} não encontrado`;
            }
            if (codigo === 409) {
                return `Já existe um registro com este ${nomeCampo || "valor"}`;
            }
            if (codigo === 422) {
                return "Dados inválidos";
            }
            return "Erro interno do servidor";
        },

        definirMensagensErros: function (listaErros) {
            this.mensagensErros = {};
            const erros409 = [];
            (Array.isArray(listaErros) ? listaErros : []).forEach((erro) => {
                if (!erro) return;
                const msg = String(erro.mensagem || "").trim();
                if (!msg) return;
                if (erro.codigo === 404 || erro.codigo === 422) {
                    if (msg !== this.mensagemPadraoErro(erro.codigo)) {
                        this.mensagensErros[erro.codigo] = msg;
                    }
                } else if (erro.codigo === 409) {
                    erros409.push(msg);
                }
            });

            if (erros409.length > 0) {
                const colunasUnicas = this.obterColunasUnicasNaEntrada();
                erros409.forEach((msg, idx) => {
                    const col = colunasUnicas[idx];
                    if (col && msg !== this.mensagemPadraoErro(409, col.nome)) {
                        this.mensagensErros[`409:${col.nome}`] = msg;
                    }
                });
            }
            this.atualizarListaErros(true);
        },

        obterColunasUnicasNaEntrada: function () {
            const acao = this.obterAcaoConsulta();
            if (acao !== "criar" && acao !== "atualizar") return [];
            const entradaBloco = typeof this.getInputTargetBlock === "function"
                ? this.getInputTargetBlock("ENTRADA")
                : null;
            if (!entradaBloco || entradaBloco.type !== "dto_block") return [];

            const camposEntrada = typeof entradaBloco.obterCamposSelecionados === "function"
                ? entradaBloco.obterCamposSelecionados()
                : [];
            const colunas = lerColunasTabelaDoWorkspace(this.workspace);
            return colunas.filter((c) => c.unico && !c.chave_primaria && c.nome && camposEntrada.includes(c.nome));
        },

        obterErrosDaRota: function (erro404Bruto) {
            const erros = [];
            const acao = this.obterAcaoConsulta();
            const aceita404 = acao === "buscar_por_id" || acao === "atualizar" || acao === "excluir";
            const usa404 = aceita404 && (erro404Bruto !== undefined
                ? Boolean(erro404Bruto)
                : this.getFieldValue("ERRO_404") === "TRUE");

            if (usa404) {
                const padrao404 = this.mensagemPadraoErro(404);
                const salva404 = this.mensagensErros && this.mensagensErros[404] ? String(this.mensagensErros[404]).trim() : "";
                erros.push({
                    chave: "404",
                    codigo: 404,
                    mensagem: salva404 || padrao404,
                    mensagemSalva: salva404,
                    padrao: padrao404,
                    editavel: true
                });
            }

            const colunasUnicas = this.obterColunasUnicasNaEntrada();
            colunasUnicas.forEach((col) => {
                const chave = `409:${col.nome}`;
                const padrao409 = this.mensagemPadraoErro(409, col.nome);
                const salva409 = this.mensagensErros && this.mensagensErros[chave] ? String(this.mensagensErros[chave]).trim() : "";
                erros.push({
                    chave,
                    codigo: 409,
                    mensagem: salva409 || padrao409,
                    mensagemSalva: salva409,
                    padrao: padrao409,
                    editavel: true
                });
            });

            const entradaBloco = typeof this.getInputTargetBlock === "function"
                ? this.getInputTargetBlock("ENTRADA")
                : null;
            const temDtoEntrada = Boolean(entradaBloco && entradaBloco.type === "dto_block");
            const parametros = this.obterParametrosComTipos();
            const temParametroTipado = parametros.some((p) => Boolean(p && p.tipo));

            if (temDtoEntrada || temParametroTipado) {
                const padrao422 = this.mensagemPadraoErro(422);
                const salva422 = this.mensagensErros && this.mensagensErros[422] ? String(this.mensagensErros[422]).trim() : "";
                erros.push({
                    chave: "422",
                    codigo: 422,
                    mensagem: salva422 || padrao422,
                    mensagemSalva: salva422,
                    padrao: padrao422,
                    editavel: true
                });
            }

            erros.push({
                chave: "500",
                codigo: 500,
                mensagem: this.mensagemPadraoErro(500),
                mensagemSalva: this.mensagemPadraoErro(500),
                padrao: this.mensagemPadraoErro(500),
                editavel: false
            });

            return erros;
        },

        atualizarListaErros: function (forcar = false, erro404Bruto = undefined) {
            const erros = this.obterErrosDaRota(erro404Bruto);
            const campoToggle = this.getField("ERROS_TOGGLE");
            if (campoToggle) {
                const seta = this.errosExpandidos ? "▾" : "▸";
                const titulo = `${seta} Erros (${erros.length})`;
                if (campoToggle.getValue() !== titulo) {
                    campoToggle.setValue(titulo);
                }
            }

            const chave = `${this.errosExpandidos ? "1" : "0"}:${erros.map((e) => `${e.chave}:${e.padrao}`).join("|")}`;
            if (!forcar && chave === this.errosRenderizadosChave) {
                return erros;
            }
            this.errosRenderizadosChave = chave;

            const eventosDisponiveis = Blockly.Events && typeof Blockly.Events.disable === "function";
            if (eventosDisponiveis) Blockly.Events.disable();
            try {
                (this.inputList || [])
                    .filter((entrada) => entrada.name.startsWith("ERRO_ITEM_"))
                    .map((entrada) => entrada.name)
                    .forEach((nome) => this.removeInput(nome, true));

                if (this.errosExpandidos) {
                    erros.forEach((erro, idx) => {
                        const input = this.appendDummyInput(`ERRO_ITEM_${erro.codigo}_${idx}`)
                            .appendField(`${erro.codigo}`);
                        if (erro.editavel) {
                            input.appendField(
                                criarCampoMensagemErro(erro.mensagemSalva, erro.padrao, (novoValor) => {
                                    if (!this.mensagensErros) this.mensagensErros = {};
                                    const limpo = String(novoValor || "").trim();
                                    if (limpo) {
                                        this.mensagensErros[erro.chave] = limpo;
                                    } else {
                                        delete this.mensagensErros[erro.chave];
                                    }
                                }),
                                `ERRO_MSG_${erro.codigo}_${idx}`
                            );
                        } else {
                            input.appendField(new Blockly.FieldLabel(erro.mensagem), `ERRO_MSG_${erro.codigo}_${idx}`);
                        }
                    });
                }
            } finally {
                if (eventosDisponiveis) Blockly.Events.enable();
            }

            if (this.getSvgRoot && this.getSvgRoot() && typeof this.render === "function") this.render();
            return erros;
        },

        atualizarResumoResposta: function (codigoBruto, erro404Bruto) {
            const erros = this.atualizarListaErros(false, erro404Bruto);
            const campoResumo = this.getField("RESUMO_RESPOSTA_LABEL");
            if (!campoResumo) return;

            const codigo = String(codigoBruto !== undefined ? codigoBruto : (this.getFieldValue("CODIGO_SUCESSO") || "200"));
            const rotuloCodigo = codigo === "201"
                ? "201 criado"
                : codigo === "204"
                    ? "204 sem conteúdo"
                    : "200 OK";

            const acao = this.obterAcaoConsulta();
            const exclusaoLogicaAtiva = tabelaTemExclusaoLogicaNoWorkspace(this.workspace);
            const partes = [rotuloCodigo];
            if (exclusaoLogicaAtiva && acao === "excluir") {
                partes.push("exclusão lógica");
            }
            const codigosErros = Array.from(new Set(erros.map((e) => String(e.codigo))));
            const texto = [...partes, ...codigosErros].join(" · ");
            if (campoResumo.getValue() !== texto) {
                campoResumo.setValue(texto);
            }
            if (this.getSvgRoot && this.getSvgRoot() && typeof this.render === "function") this.render();
        },

        onchange: function (evento) {
            if (!this.workspace || this.isInFlyout || !evento || evento.isUiEvent) return;
            this.atualizarUrlFinal();
            this.atualizarParametrosUrl();
            this.notificarFuncaoFilha();
            this.sincronizarRespostaPorAcao();
        }
    };

    // A Função continua contendo exatamente uma Consulta.
    Blockly.Blocks.route_function = {
        init: function () {
            this.appendDummyInput()
                .appendField("Função")
                .appendField("nome")
                .appendField(new Blockly.FieldTextInput("listar_recursos", (novoNome) => {
                    this.atualizarCadeiaCamadas(novoNome);
                    return novoNome;
                }), "NOME_FUNCAO");

            this.appendDummyInput("CADEIA_CAMADAS")
                .appendField(new Blockly.FieldLabel(""), "CADEIA");

            this.appendDummyInput("EFEITO_EXCLUSAO_LOGICA")
                .appendField(new Blockly.FieldLabel(""), "EFEITO_EXCLUSAO_LABEL");

            this.appendStatementInput("CONSULTA")
                .setCheck("Consulta")
                .appendField("Consulta");

            this.setPreviousStatement(true, "Funcao");
            // Sem conexão seguinte: a Rota aceita somente uma Função.
            this.setColour(CORES.funcao);
            this.setTooltip("Define o nome da função da rota e recebe uma única Consulta.");
            this.setInputsInline(false);
            this.atualizarCadeiaCamadas(this.getFieldValue("NOME_FUNCAO"));
        },

        atualizarCadeiaCamadas: function (nomeBruto, caminhoBruto) {
            const campo = this.getField("CADEIA");
            if (!campo) return;
            const nome = String(nomeBruto !== undefined ? nomeBruto : (this.getFieldValue("NOME_FUNCAO") || "")).trim() || "-";
            let caminho = caminhoBruto;
            if (caminho === undefined) {
                const pai = typeof this.getParent === "function" ? this.getParent() : null;
                caminho = pai && pai.type === "api_route" ? pai.getFieldValue("CAMINHO") : "";
            }
            const parametros = extrairParametrosCaminho(caminho);
            const sufixoParametros = parametros.length > 0 ? `(${parametros.join(", ")})` : "";
            const assinatura = `${nome}${sufixoParametros}`;
            const texto = `controller.${assinatura} → service.${assinatura} → repository.${assinatura}`;
            if (campo.getValue() !== texto) {
                campo.setValue(texto);
            }

            const entradaEfeito = this.getInput("EFEITO_EXCLUSAO_LOGICA");
            const campoEfeito = this.getField("EFEITO_EXCLUSAO_LABEL");
            if (entradaEfeito && campoEfeito) {
                const consulta = typeof this.getInputTargetBlock === "function"
                    ? this.getInputTargetBlock("CONSULTA")
                    : null;
                const acao = consulta && typeof consulta.getFieldValue === "function"
                    ? consulta.getFieldValue("ACAO")
                    : null;
                const exclusaoAtiva = tabelaTemExclusaoLogicaNoWorkspace(this.workspace);
                let textoEfeito = "";
                if (exclusaoAtiva && acao === "excluir") {
                    textoEfeito = "deletar: marca ativo como falso";
                } else if (exclusaoAtiva && acao === "listar") {
                    textoEfeito = "buscar todos: considera apenas ativo = verdadeiro";
                } else if (exclusaoAtiva && acao === "buscar_por_id") {
                    textoEfeito = "buscar por id: considera apenas ativo = verdadeiro";
                }
                if (campoEfeito.getValue() !== textoEfeito) {
                    campoEfeito.setValue(textoEfeito);
                }
                if (typeof entradaEfeito.setVisible === "function") {
                    entradaEfeito.setVisible(Boolean(textoEfeito));
                }
            }
        },

        onchange: function (evento) {
            if (!this.workspace || this.isInFlyout || !evento || evento.isUiEvent) return;
            this.atualizarCadeiaCamadas();
        }
    };

    // Consulta só pode ser encaixada dentro de uma Função.
    Blockly.Blocks.repository_query = {
        init: function () {
            this.appendDummyInput()
                .appendField("Consulta")
                .appendField("ação")
                .appendField(new Blockly.FieldDropdown([
                    ["buscar todos", "listar"],
                    ["buscar por id", "buscar_por_id"],
                    ["registrar", "criar"],
                    ["atualizar", "atualizar"],
                    ["deletar", "excluir"]
                ]), "ACAO");

            this.setPreviousStatement(true, "Consulta");
            // Sem conexão seguinte: a Função aceita somente uma Consulta.
            this.setColour(CORES.consulta);
            this.setTooltip("Ação que será executada pela função no repository.");
        }
    };

    // Converte nomes com espaços, acentos ou underscore para PascalCase válido em Python.
    function nomeClassePersonagem(nome) {
        const semAcentos = String(nome || "personagem")
            .normalize("NFD")
            .replace(/[\u0300-\u036f]/g, "");

        return semAcentos
            .split(/[^a-zA-Z0-9]+/)
            .filter(Boolean)
            .map((parte) => parte.charAt(0).toUpperCase() + parte.slice(1).toLowerCase())
            .join("") || "Personagem";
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

    function tabelaTemExclusaoLogicaNoWorkspace(workspace) {
        if (!workspace || typeof workspace.getAllBlocks !== "function") return false;
        const raiz = workspace.getAllBlocks(false)
            .find((bloco) => bloco.type === "character_root" && !bloco.getParent());
        const tabela = raiz ? raiz.getInputTargetBlock("TABELA") : null;
        return Boolean(tabela && tabela.getFieldValue("EXCLUSAO_LOGICA") === "TRUE");
    }

    function tabelaTemRelacoesNoWorkspace(workspace) {
        if (!workspace || typeof workspace.getAllBlocks !== "function") return false;
        const raiz = workspace.getAllBlocks(false)
            .find((bloco) => bloco.type === "character_root" && !bloco.getParent());
        const tabela = raiz ? raiz.getInputTargetBlock("TABELA") : null;
        if (!tabela || tabela.getFieldValue("TEM_RELACIONAMENTOS") !== "TRUE") return false;
        return Array.isArray(tabela.relacionamentos) && tabela.relacionamentos.length > 0;
    }

    // A Tabela do próprio workspace é a única fonte verdadeira das colunas.
    // Nenhuma lista de nomes/tipos é mantida como cópia no DTO.
    function lerColunasTabelaDoWorkspace(workspace) {
        if (!workspace || typeof workspace.getAllBlocks !== "function") return [];

        const raiz = workspace.getAllBlocks(false)
            .find((bloco) => bloco.type === "character_root" && !bloco.getParent());
        const tabela = raiz ? raiz.getInputTargetBlock("TABELA") : null;
        if (!tabela) return [];

        const colunas = [];
        let atual = tabela.getInputTargetBlock("COLUNAS");
        while (atual) {
            if (atual.type === "primary_key_column") {
                colunas.push({
                    id: atual.id,
                    nome: "id",
                    tipo: "inteiro",
                    obrigatorio: true,
                    unico: true,
                    chave_primaria: true,
                    automatica: true
                });
            } else if (atual.type === "auto_column") {
                colunas.push({
                    id: atual.id,
                    nome: atual.nomeAuto || "",
                    tipo: atual.tipoAuto || "data_hora",
                    obrigatorio: true,
                    unico: false,
                    chave_primaria: false,
                    automatica: true,
                    origemAuto: atual.origemAuto || ""
                });
            } else if (atual.type === "entity_column") {
                colunas.push({
                    id: atual.id,
                    nome: atual.getFieldValue("NOME") || "",
                    tipo: atual.getFieldValue("TIPO") || "",
                    obrigatorio: atual.getFieldValue("OBRIGATORIO") === "TRUE",
                    unico: atual.getFieldValue("UNICO") === "TRUE",
                    chave_primaria: false,
                    automatica: false
                });
            }
            atual = atual.getNextBlock();
        }
        return colunas;
    }

    function obterPapelDTOConectado(bloco) {
        const pai = bloco && typeof bloco.getParent === "function" ? bloco.getParent() : null;
        if (!pai || pai.type !== "api_route" || typeof pai.getInputWithBlock !== "function") return null;
        const entrada = pai.getInputWithBlock(bloco);
        if (!entrada) return null;
        if (entrada.name === "ENTRADA") return "ENTRADA";
        if (entrada.name === "SAIDA") return "SAIDA";
        return null;
    }

    function obterAcaoConsultaDaRota(bloco) {
        const pai = bloco && typeof bloco.getParent === "function" ? bloco.getParent() : null;
        if (!pai || pai.type !== "api_route" || typeof pai.getInputTargetBlock !== "function") return null;
        const funcao = pai.getInputTargetBlock("FUNCAO");
        const consulta = funcao && typeof funcao.getInputTargetBlock === "function"
            ? funcao.getInputTargetBlock("CONSULTA")
            : null;
        return consulta && typeof consulta.getFieldValue === "function"
            ? (consulta.getFieldValue("ACAO") || null)
            : null;
    }

    function obterNomePersonagemDoWorkspace(workspace) {
        const raiz = workspace && workspace.getAllBlocks(false)
            .find((bloco) => bloco.type === "character_root" && !bloco.getParent());
        const valor = raiz ? String(raiz.getFieldValue("NOME_PERSONAGEM") || "") : "";
        const nome = valor.replace(/^Personagem:\s*/i, "").trim();
        if (nome) return nome;

        return window.FastAPIBlocks && typeof window.FastAPIBlocks.getActiveCharacterName === "function"
            ? window.FastAPIBlocks.getActiveCharacterName()
            : "personagem";
    }

    // ---------------------------------------------------------------------
    // DTOs e opções explícitas de ausência de entrada/saída
    // ---------------------------------------------------------------------

    Blockly.Blocks.dto_block = {
        init: function () {
            this.papelDTO = null;
            this.nomeDTOFixo = null;
            this.retornaLista = false;
            this.ultimaAcaoObservada = null;
            this.selecaoPorId = new Map();
            this.colunasRenderizadas = [];
            this.sincronizandoDTO = false;

            this.appendDummyInput("CABECALHO")
                .appendField("DTO")
                .appendField(new Blockly.FieldLabelSerializable(""), "INDICADOR_LISTA")
                .appendField(new Blockly.FieldLabelSerializable("PersonagemEntrada"), "NOME_DTO");

            this.setPreviousStatement(true, "Dto");
            // Sem conexão seguinte: cada encaixe da Rota recebe somente um DTO.
            this.setColour(CORES.dto);
            this.setTooltip("Seleciona, em tempo real, quais colunas da Tabela entram ou saem pela rota.");
            this.setInputsInline(false);
            this.atualizarIndicadorLista();
            this.reconstruirCamposColunas([]);
        },

        // Salva somente a escolha do usuário e o nome já fixado no encaixe.
        // Os nomes/tipos das colunas nunca são armazenados como fonte de dados do DTO.
        saveExtraState: function () {
            return {
                papel: this.papelDTO,
                nomeFixo: this.nomeDTOFixo,
                retornaLista: Boolean(this.retornaLista),
                ultimaAcao: this.ultimaAcaoObservada,
                selecoes: Array.from(this.selecaoPorId.entries()).map(([id, marcada]) => ({
                    id: String(id),
                    marcada: Boolean(marcada)
                }))
            };
        },

        loadExtraState: function (estado) {
            this.papelDTO = estado && estado.papel ? estado.papel : null;
            this.nomeDTOFixo = estado && (estado.nomeFixo || estado.nomeDTO)
                ? String(estado.nomeFixo || estado.nomeDTO)
                : null;
            this.retornaLista = Boolean(estado && estado.retornaLista);
            this.ultimaAcaoObservada = estado && estado.ultimaAcao ? String(estado.ultimaAcao) : null;
            this.selecaoPorId = new Map();

            if (estado && Array.isArray(estado.selecoes)) {
                estado.selecoes.forEach((selecao) => {
                    if (selecao && selecao.id !== undefined) {
                        this.selecaoPorId.set(String(selecao.id), Boolean(selecao.marcada));
                    }
                });
            } else if (estado && Array.isArray(estado.selecionados)) {
                // Compatibilidade com o formato intermediário que salvava apenas os marcados.
                estado.selecionados.forEach((id) => this.selecaoPorId.set(String(id), true));
            } else if (estado && Array.isArray(estado.colunas)) {
                // Migração de workspaces salvos na versão anterior do editor.
                estado.colunas.forEach((coluna) => {
                    if (coluna && coluna.id !== undefined) {
                        this.selecaoPorId.set(String(coluna.id), Boolean(coluna.marcada));
                    }
                });
            }

            if (this.nomeDTOFixo && this.getField("NOME_DTO")) {
                this.setFieldValue(this.nomeDTOFixo, "NOME_DTO");
            }
            this.atualizarIndicadorLista();
            this.reconstruirCamposColunas(lerColunasTabelaDoWorkspace(this.workspace));
        },

        atualizarIndicadorLista: function () {
            const campoIndicador = this.getField("INDICADOR_LISTA");
            if (!campoIndicador) return;
            const mostrar = this.papelDTO === "SAIDA" && Boolean(this.retornaLista);
            const textoAtual = campoIndicador.getValue();
            const novoTexto = mostrar ? "lista de" : "";
            if (textoAtual !== novoTexto) {
                campoIndicador.setValue(novoTexto);
            }
            if (typeof campoIndicador.setVisible === "function") {
                campoIndicador.setVisible(mostrar);
            }
        },

        // Define o nome uma única vez, quando o DTO entra em Entrada ou Saída.
        fixarNomeNoEncaixe: function () {
            const papelConectado = obterPapelDTOConectado(this);
            if (!papelConectado) return false;

            if (!this.papelDTO) this.papelDTO = papelConectado;
            if (!this.nomeDTOFixo) {
                const nomePersonagem = obterNomePersonagemDoWorkspace(this.workspace);
                const sufixo = this.papelDTO === "SAIDA" ? "Saida" : "Entrada";
                this.nomeDTOFixo = `${nomeClassePersonagem(nomePersonagem)}${sufixo}`;
                this.setFieldValue(this.nomeDTOFixo, "NOME_DTO");
                return true;
            }
            if (this.getFieldValue("NOME_DTO") !== this.nomeDTOFixo) {
                this.setFieldValue(this.nomeDTOFixo, "NOME_DTO");
                return true;
            }
            return false;
        },

        onchange: function (evento) {
            if (!this.workspace || this.isInFlyout || !evento || evento.isUiEvent) return;
            if (evento.type === Blockly.Events.BLOCK_MOVE
                || evento.type === Blockly.Events.BLOCK_CREATE
                || evento.type === Blockly.Events.BLOCK_DELETE
                || evento.type === Blockly.Events.BLOCK_CHANGE) {
                this.sincronizarComTabelaAtual();
            }
        },

        // Mantém os checkboxes sincronizados com os blocos Coluna existentes agora.
        sincronizarComTabelaAtual: function () {
            if (this.sincronizandoDTO) return [];
            this.sincronizandoDTO = true;

            try {
                const papelAnterior = this.papelDTO;
                const listaAnterior = this.retornaLista;
                const nomeMudou = this.fixarNomeNoEncaixe();
                const papelMudou = papelAnterior !== this.papelDTO;

                if (this.papelDTO === "SAIDA") {
                    const acaoAtual = obterAcaoConsultaDaRota(this);
                    if (acaoAtual !== this.ultimaAcaoObservada) {
                        if (acaoAtual === "listar") {
                            this.retornaLista = true;
                        }
                        this.ultimaAcaoObservada = acaoAtual;
                    }
                }
                const listaMudou = listaAnterior !== this.retornaLista;
                this.atualizarIndicadorLista();

                const colunasTabela = lerColunasTabelaDoWorkspace(this.workspace);
                const colunasAtuais = colunasTabela.filter((coluna) => {
                    if (this.papelDTO === "ENTRADA"
                        && coluna.automatica
                        && (coluna.nome === "criado_em" || coluna.nome === "atualizado_em")) {
                        return false;
                    }
                    return true;
                });
                const idsAtuais = new Set(colunasAtuais.map((coluna) => String(coluna.id)));

                const selecaoAnterior = new Map();
                this.colunasRenderizadas.forEach((coluna, indice) => {
                    const valor = this.getFieldValue(`MARCAR_${indice}`);
                    selecaoAnterior.set(String(coluna.id), valor === null || valor === undefined
                        ? Boolean(this.selecaoPorId.get(String(coluna.id)))
                        : valor === "TRUE");
                });

                const removidasMarcadas = this.colunasRenderizadas
                    .filter((coluna) => !idsAtuais.has(String(coluna.id)) && selecaoAnterior.get(String(coluna.id)))
                    .map((coluna) => coluna.nome || "(coluna sem nome)");

                // Remove seleções de colunas que já não existem na Tabela.
                Array.from(this.selecaoPorId.keys()).forEach((id) => {
                    if (!idsAtuais.has(String(id))) this.selecaoPorId.delete(String(id));
                });

                // Só fixa padrões quando o DTO já está encaixado em Entrada ou Saída.
                // Isso evita que o evento CREATE de um bloco ainda solto marque id indevidamente.
                if (this.papelDTO) {
                    colunasAtuais.forEach((coluna) => {
                        const id = String(coluna.id);
                        if (!this.selecaoPorId.has(id)) {
                            const marcada = !(this.papelDTO === "ENTRADA" && coluna.nome.toLowerCase() === "id");
                            this.selecaoPorId.set(id, marcada);
                        }
                    });
                }

                const mudouEstrutura = this.colunasRenderizadas.length !== colunasAtuais.length
                    || colunasAtuais.some((coluna, indice) => {
                        const anterior = this.colunasRenderizadas[indice];
                        return !anterior
                            || String(anterior.id) !== String(coluna.id)
                            || anterior.nome !== coluna.nome
                            || anterior.tipo !== coluna.tipo;
                    });

                if (mudouEstrutura || papelMudou || listaMudou) {
                    this.reconstruirCamposColunas(colunasAtuais);
                } else if (nomeMudou && this.getSvgRoot && this.getSvgRoot() && typeof this.render === "function") {
                    this.render();
                }

                if (removidasMarcadas.length > 0) {
                    this.setWarningText(
                        `Coluna(s) marcada(s) removida(s) da Tabela: ${removidasMarcadas.join(", ")}.`,
                        "dto-sync"
                    );
                } else {
                    this.setWarningText(null, "dto-sync");
                }

                return removidasMarcadas;
            } finally {
                this.sincronizandoDTO = false;
            }
        },

        // Reconstrói a lista visual usando sempre a lista recém-lida da Tabela.
        reconstruirCamposColunas: function (colunasAtuais) {
            const colunas = Array.isArray(colunasAtuais)
                ? colunasAtuais
                : lerColunasTabelaDoWorkspace(this.workspace);

            const eventosDisponiveis = Blockly.Events && typeof Blockly.Events.disable === "function";
            if (eventosDisponiveis) Blockly.Events.disable();
            try {
                (this.inputList || [])
                    .filter((entrada) => entrada.name === "DTO_RETORNA_LISTA"
                        || entrada.name === "DTO_SEM_COLUNAS"
                        || entrada.name === "DTO_AVISO_RELACOES"
                        || entrada.name.startsWith("DTO_COLUNA_"))
                    .map((entrada) => entrada.name)
                    .forEach((nome) => this.removeInput(nome, true));

                if (this.papelDTO === "SAIDA") {
                    this.appendDummyInput("DTO_RETORNA_LISTA")
                        .appendField(new Blockly.FieldCheckbox(this.retornaLista ? "TRUE" : "FALSE", (novoValor) => {
                            this.retornaLista = novoValor === true || novoValor === "TRUE";
                            this.atualizarIndicadorLista();
                            if (this.getSvgRoot && this.getSvgRoot() && typeof this.render === "function") {
                                this.render();
                            }
                            return novoValor;
                        }), "RETORNA_LISTA")
                        .appendField("retorna lista");
                }
                this.atualizarIndicadorLista();

                if (colunas.length === 0) {
                    this.appendDummyInput("DTO_SEM_COLUNAS")
                        .appendField("Nenhuma coluna disponível na Tabela");
                } else {
                    colunas.forEach((coluna, indice) => {
                        const id = String(coluna.id);
                        const marcada = this.selecaoPorId.has(id)
                            ? Boolean(this.selecaoPorId.get(id))
                            : !(this.papelDTO === "ENTRADA" && coluna.nome.toLowerCase() === "id");
                        this.appendDummyInput(`DTO_COLUNA_${indice}`)
                            .appendField(new Blockly.FieldCheckbox(marcada ? "TRUE" : "FALSE", (novoValor) => {
                                this.selecaoPorId.set(id, novoValor === true || novoValor === "TRUE");
                                return novoValor;
                            }), `MARCAR_${indice}`)
                            .appendField(coluna.nome || "(coluna sem nome)");
                    });
                }

                this.colunasRenderizadas = colunas.map((coluna) => ({
                    id: String(coluna.id),
                    nome: String(coluna.nome || ""),
                    tipo: String(coluna.tipo || ""),
                    chave_primaria: Boolean(coluna.chave_primaria)
                }));

                if (tabelaTemRelacoesNoWorkspace(this.workspace)) {
                    this.appendDummyInput("DTO_AVISO_RELACOES")
                        .appendField("campos de relação não entram no DTO nesta versão");
                }
            } finally {
                if (eventosDisponiveis) Blockly.Events.enable();
            }

            if (this.getSvgRoot && this.getSvgRoot() && typeof this.render === "function") this.render();
        },

        // A leitura para JSON consulta a Tabela novamente, em vez de confiar no snapshot visual.
        obterCamposSelecionados: function () {
            this.sincronizarComTabelaAtual();
            const colunasAtuais = lerColunasTabelaDoWorkspace(this.workspace).filter((coluna) => {
                if (this.papelDTO === "ENTRADA"
                    && coluna.automatica
                    && (coluna.nome === "criado_em" || coluna.nome === "atualizado_em")) {
                    return false;
                }
                return true;
            });
            return colunasAtuais
                .filter((coluna) => Boolean(this.selecaoPorId.get(String(coluna.id))))
                .map((coluna) => coluna.nome);
        },

        definirCamposSelecionados: function (nomesSelecionados) {
            const selecionados = new Set((nomesSelecionados || []).map(String));
            const colunasAtuais = lerColunasTabelaDoWorkspace(this.workspace);
            this.selecaoPorId = new Map(colunasAtuais.map((coluna) => [
                String(coluna.id),
                selecionados.has(String(coluna.nome))
            ]));
            this.reconstruirCamposColunas(colunasAtuais);
        },

        obterRetornaLista: function () {
            return this.papelDTO === "SAIDA" && Boolean(this.retornaLista);
        },

        definirRetornaLista: function (retornaLista) {
            this.retornaLista = Boolean(retornaLista);
            this.atualizarIndicadorLista();
            const campo = this.getField("RETORNA_LISTA");
            if (campo) {
                campo.setValue(this.retornaLista ? "TRUE" : "FALSE");
            }
            if (this.getSvgRoot && this.getSvgRoot() && typeof this.render === "function") {
                this.render();
            }
        }
    };

    Blockly.Blocks.no_entry_block = {
        init: function () {
            this.appendDummyInput().appendField("Sem entrada");
            this.setPreviousStatement(true, "SemEntrada");
            this.setColour(CORES.dto);
            this.setTooltip("Indica que esta rota não recebe dados de entrada.");
        }
    };

    Blockly.Blocks.no_output_block = {
        init: function () {
            this.appendDummyInput().appendField("Sem saída");
            this.setPreviousStatement(true, "SemSaida");
            this.setColour(CORES.dto);
            this.setTooltip("Indica que esta rota não devolve dados.");
        }
    };

    // ---------------------------------------------------------------------
    // Toolboxes por contexto
    // ---------------------------------------------------------------------

    window.FastAPIBlocksToolboxes = {
        aplicacao: {
            kind: "categoryToolbox",
            contents: [
                {
                    kind: "category",
                    name: "Início",
                    colour: CORES.aplicacao,
                    contents: [
                        { kind: "block", type: "application_root" }
                    ]
                },
                {
                    kind: "category",
                    name: "Dependências",
                    colour: CORES.dependencias,
                    contents: [
                        { kind: "block", type: "dependencies_container" },
                        { kind: "block", type: "package_item" }
                    ]
                },
                {
                    kind: "category",
                    name: "Banco de dados",
                    colour: CORES.banco,
                    contents: [
                        { kind: "block", type: "database_container" },
                        { kind: "block", type: "db_postgres" },
                        { kind: "block", type: "db_mysql" }
                    ]
                }
            ]
        },

        personagem: {
            kind: "categoryToolbox",
            contents: [
                {
                    kind: "category",
                    name: "Início",
                    colour: CORES.personagem,
                    contents: [
                        { kind: "block", type: "character_root" }
                    ]
                },
                {
                    kind: "category",
                    name: "Tabela",
                    colour: CORES.tabela,
                    contents: [
                        { kind: "block", type: "entity_table" },
                        { kind: "block", type: "entity_column" }
                    ]
                },
                {
                    kind: "category",
                    name: "Rotas",
                    colour: CORES.rota,
                    contents: [
                        { kind: "block", type: "route_prefix" },
                        { kind: "block", type: "api_route" },
                        { kind: "block", type: "dto_block" },
                        { kind: "block", type: "no_entry_block" },
                        { kind: "block", type: "no_output_block" },
                        { kind: "block", type: "route_function" },
                        { kind: "block", type: "repository_query" }
                    ]
                }
            ]
        }
    };
})();
