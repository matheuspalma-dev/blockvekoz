import { gerarProjeto as gerarArquivosProjeto } from "./gerador/index.js";
import { baixarArquivo, empacotarZip } from "./exportar.js";

/*
 * Controla a interface, os workspaces Blockly e os arquivos locais.
 * O código foi mantido em JavaScript puro para facilitar o estudo.
 */
(function () {
    "use strict";

    const CHAVE_LOCAL_STORAGE = "fastapi-blocks-projeto-v2";
    const CHAVE_LOCAL_STORAGE_ANTIGA = "fastapi-blocks-projeto-v1";
    const FORMATO_ARQUIVO = 1;
    const DEBOUNCE_PERSISTENCIA_MS = 500;
    const DEBOUNCE_JSON_MS = 300;

    const elementos = {
        stage: document.getElementById("workspaceStage"),
        projectNameDisplay: document.getElementById("projectNameDisplay"),
        contextIcon: document.getElementById("contextIcon"),
        contextTitle: document.getElementById("contextTitle"),
        workspaceHint: document.getElementById("workspaceHint"),
        characterList: document.getElementById("characterList"),
        addCharacterButton: document.getElementById("addCharacterButton"),
        validationArea: document.getElementById("validationArea"),
        validationTitle: document.getElementById("validationTitle"),
        validationMessage: document.getElementById("validationMessage"),
        validationList: document.getElementById("validationList"),
        validationCount: document.getElementById("validationCount"),
        toggleJsonButton: document.getElementById("toggleJsonButton"),
        jsonPanel: document.getElementById("jsonPanel"),
        copyJsonButton: document.getElementById("copyJsonButton"),
        jsonTabButton: document.getElementById("jsonTabButton"),
        apiTabButton: document.getElementById("apiTabButton"),
        jsonPreview: document.getElementById("jsonPreview"),
        apiPreview: document.getElementById("apiPreview"),
        saveProjectButton: document.getElementById("saveProjectButton"),
        openProjectButton: document.getElementById("openProjectButton"),
        openProjectInput: document.getElementById("openProjectInput"),
        downloadZipButton: document.getElementById("downloadZipButton"),
        copyApiButton: document.getElementById("copyApiButton"),
        resetEditorButton: document.getElementById("resetEditorButton"),
        storageStatusDot: document.getElementById("storageStatusDot"),
        storageStatusText: document.getElementById("storageStatusText"),
        toastRegion: document.getElementById("toastRegion")
    };

    const state = {
        workspaceAplicacao: null,
        workspacePersonagem: null,
        containers: new Map(),
        // Guarda a identidade do chapéu protegido de cada workspace.
        raizesProtegidas: new Map(),
        workspaceAtivo: null,
        chaveWorkspaceAtivo: null,
        personagens: [],
        layout: {
            aplicacao: {},
            personagens: {}
        },
        contextoAtivo: "aplicacao",
        activeCharacterId: null,
        nomePersonagemEmCriacao: null,
        contadorPersonagens: 0,
        carregando: false,
        reiniciando: false,
        abaPrevia: "json",
        temErrosGeracao: true,
        temporizadorValidacao: null,
        temporizadorJson: null,
        temporizadorPersistencia: null,
        blocosEmRemocao: new Set()
    };

    const ICONE_APLICACAO = `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <path d="M12 8.2a3.8 3.8 0 1 0 0 7.6 3.8 3.8 0 0 0 0-7.6Z"/>
            <path d="M19.2 13.4a7.5 7.5 0 0 0 0-2.8l1.5-1.1-1.5-2.6-1.8.7a7.8 7.8 0 0 0-2.4-1.4L14.7 4h-3.1l-.3 2.2A7.8 7.8 0 0 0 8.9 7.6l-1.8-.7-1.5 2.6 1.5 1.1a7.5 7.5 0 0 0 0 2.8l-1.5 1.1 1.5 2.6 1.8-.7a7.8 7.8 0 0 0 2.4 1.4l.3 2.2h3.1l.3-2.2a7.8 7.8 0 0 0 2.4-1.4l1.8.7 1.5-2.6-1.5-1.1Z"/>
        </svg>`;

    const ICONE_PERSONAGEM = `
        <svg viewBox="0 0 24 24" aria-hidden="true">
            <circle cx="12" cy="8" r="3.2"/>
            <path d="M5.5 20a6.5 6.5 0 0 1 13 0"/>
        </svg>`;

    function obterPersonagemAtivo() {
        return state.personagens.find((item) => item.id === state.activeCharacterId) || null;
    }

    function garantirDadosPadraoPersonagem(nome) {
        const n = String(nome || "personagem").toLowerCase();
        return {
            nome: n,
            prefixo: `/${n}`,
            tabela: {
                nome: n,
                datas_automaticas: false,
                exclusao_logica: false,
                colunas: [
                    { nome: "id", tipo: "inteiro", obrigatorio: true, unico: true, valor_padrao: null, tamanho_maximo: null, chave_primaria: true }
                ],
                relacionamentos: { ativo: false, lista: [] }
            },
            rotas: []
        };
    }

    function obterPosicaoBloco(bloco) {
        if (!bloco || typeof bloco.getRelativeToSurfaceXY !== "function") return null;
        const pos = bloco.getRelativeToSurfaceXY();
        if (!pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return null;
        return { x: Math.round(pos.x), y: Math.round(pos.y) };
    }

    function moverBlocoParaPosicao(bloco, pos) {
        if (!bloco || !pos || !Number.isFinite(pos.x) || !Number.isFinite(pos.y)) return;
        const atual = obterPosicaoBloco(bloco);
        if (!atual || typeof bloco.moveBy !== "function") return;
        bloco.moveBy(pos.x - atual.x, pos.y - atual.y);
    }

    function capturarLayoutAplicacao() {
        if (!state.workspaceAplicacao) return;
        const appLayout = {};
        const inicio = obterRaiz(state.workspaceAplicacao, "application_root");
        const deps = obterRaizOuBloco(state.workspaceAplicacao, "dependencies_container");
        const banco = obterRaizOuBloco(state.workspaceAplicacao, "database_container");
        const posInicio = obterPosicaoBloco(inicio);
        const posDeps = obterPosicaoBloco(deps);
        const posBanco = obterPosicaoBloco(banco);
        if (posInicio) appLayout.inicio = posInicio;
        if (posDeps) appLayout.dependencias = posDeps;
        if (posBanco) appLayout.banco = posBanco;
        state.layout.aplicacao = appLayout;
    }

    function capturarLayoutPersonagem(personagem, workspace) {
        if (!personagem || !workspace) return;
        const persLayout = {};
        const inicio = obterRaiz(workspace, "character_root");
        const tabela = obterRaizOuBloco(workspace, "entity_table");
        const rotas = obterRaizOuBloco(workspace, "api_route");
        const posInicio = obterPosicaoBloco(inicio);
        const posTabela = obterPosicaoBloco(tabela);
        const posRotas = obterPosicaoBloco(rotas);
        if (posInicio) persLayout.inicio = posInicio;
        if (posTabela) persLayout.tabela = posTabela;
        if (posRotas) persLayout.rotas = posRotas;
        if (!state.layout.personagens) state.layout.personagens = {};
        state.layout.personagens[personagem.nome] = persLayout;
    }

    function aplicarLayoutAplicacao(workspace, layoutApp) {
        if (!workspace || !layoutApp || typeof layoutApp !== "object") return;
        const inicio = obterRaiz(workspace, "application_root");
        const deps = obterRaizOuBloco(workspace, "dependencies_container");
        const banco = obterRaizOuBloco(workspace, "database_container");
        if (inicio && layoutApp.inicio) moverBlocoParaPosicao(inicio, layoutApp.inicio);
        if (deps && !deps.getParent() && layoutApp.dependencias) moverBlocoParaPosicao(deps, layoutApp.dependencias);
        if (banco && !banco.getParent() && layoutApp.banco) moverBlocoParaPosicao(banco, layoutApp.banco);
    }

    function aplicarLayoutPersonagem(workspace, layoutPers) {
        if (!workspace || !layoutPers || typeof layoutPers !== "object") return;
        const inicio = obterRaiz(workspace, "character_root");
        const tabela = obterRaizOuBloco(workspace, "entity_table");
        const rotas = obterRaizOuBloco(workspace, "api_route");
        if (inicio && layoutPers.inicio) moverBlocoParaPosicao(inicio, layoutPers.inicio);
        if (tabela && !tabela.getParent() && layoutPers.tabela) moverBlocoParaPosicao(tabela, layoutPers.tabela);
        if (rotas && !rotas.getParent() && layoutPers.rotas) moverBlocoParaPosicao(rotas, layoutPers.rotas);
    }

    function salvarEstadoPersonagemAtivo() {
        if (state.carregando || state.contextoAtivo !== "personagem" || !state.activeCharacterId || !state.workspacePersonagem) {
            return;
        }
        const personagem = obterPersonagemAtivo();
        if (!personagem) return;
        const res = window.ProjectGenerator.gerar({
            workspaceAplicacao: state.workspaceAplicacao,
            personagens: [{ id: personagem.id, nome: personagem.nome, workspace: state.workspacePersonagem }],
            marcarErros: false
        });
        if (res && res.payload && Array.isArray(res.payload.personagens) && res.payload.personagens[0]) {
            personagem.dados = res.payload.personagens[0];
        }
        capturarLayoutPersonagem(personagem, state.workspacePersonagem);
    }

    // Os blocos usam este método para ler e gravar diretamente no estado central pelo activeCharacterId.
    window.FastAPIBlocks = {
        getActiveCharacterName: function () {
            if (state.nomePersonagemEmCriacao) return state.nomePersonagemEmCriacao;
            const personagem = obterPersonagemAtivo();
            return personagem ? personagem.nome : "personagem";
        },
        getActiveCharacterId: function () {
            return state.activeCharacterId;
        },
        notify: function (mensagem, tipo = "info") {
            mostrarToast(mensagem, tipo);
        },
        getActiveRelationships: function () {
            const personagem = obterPersonagemAtivo();
            const rels = personagem && personagem.dados && personagem.dados.tabela && personagem.dados.tabela.relacionamentos;
            if (!rels) return { ativo: false, lista: [] };
            return {
                ativo: Boolean(rels.ativo),
                lista: Array.isArray(rels.lista) ? rels.lista.map((r) => ({ ...r })) : []
            };
        },
        setActiveRelationships: function (ativo, lista) {
            const personagem = obterPersonagemAtivo();
            if (!personagem) return;
            if (!personagem.dados) personagem.dados = garantirDadosPadraoPersonagem(personagem.nome);
            if (!personagem.dados.tabela) personagem.dados.tabela = garantirDadosPadraoPersonagem(personagem.nome).tabela;
            personagem.dados.tabela.relacionamentos = {
                ativo: Boolean(ativo),
                lista: Array.isArray(lista) ? lista.map((r) => ({ ...r })) : []
            };
            agendarAtualizacao();
        },
        getOtherTablesInfo: function () {
            const idAtivo = state.activeCharacterId;
            return state.personagens
                .filter((item) => item.id !== idAtivo)
                .map((item) => {
                    const dados = item.dados || garantirDadosPadraoPersonagem(item.nome);
                    const tabela = dados.tabela || {};
                    const colunas = Array.isArray(tabela.colunas)
                        ? tabela.colunas.map((c) => ({ nome: c.nome, tipo: c.tipo })).filter((c) => c.nome)
                        : [{ nome: "id", tipo: "inteiro" }];
                    return {
                        nomePersonagem: item.nome,
                        nomeTabela: tabela.nome || item.nome,
                        colunas
                    };
                });
        },
        getIncomingRelations: function () {
            const atual = obterPersonagemAtivo();
            if (!atual) return [];
            const dadosAtual = atual.dados || garantirDadosPadraoPersonagem(atual.nome);
            const nomeTabelaAtual = (dadosAtual.tabela && dadosAtual.tabela.nome) || atual.nome;

            const entrantes = [];
            state.personagens.forEach((outro) => {
                if (outro.id === atual.id) return;
                const dadosOutro = outro.dados || {};
                const tabelaOutro = dadosOutro.tabela || {};
                const rels = tabelaOutro.relacionamentos;
                if (!rels || !rels.ativo || !Array.isArray(rels.lista)) return;
                const nomeTabelaOutro = tabelaOutro.nome || outro.nome;

                rels.lista.forEach((rel) => {
                    if (rel.tabela_alvo === nomeTabelaAtual || rel.tabela_alvo === atual.nome) {
                        entrantes.push({
                            tabelaOrigem: nomeTabelaOutro,
                            colunaLocal: rel.coluna_local,
                            colunaAlvo: rel.coluna_alvo,
                            tipo: rel.tipo
                        });
                    }
                });
            });
            return entrantes;
        }
    };

    // ---------------------------------------------------------------------
    // Utilidades gerais
    // ---------------------------------------------------------------------

    function gerarId() {
        if (window.crypto && typeof window.crypto.randomUUID === "function") {
            return window.crypto.randomUUID();
        }
        return `personagem-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }

    function mostrarToast(mensagem, tipo = "info", duracao = 3800) {
        const toast = document.createElement("div");
        toast.className = `toast ${tipo === "error" ? "is-error" : tipo === "success" ? "is-success" : tipo === "warning" ? "is-warning" : ""}`;
        toast.textContent = mensagem;
        elementos.toastRegion.appendChild(toast);
        window.setTimeout(() => toast.remove(), duracao);
    }

    function normalizarNomeArquivo(nome) {
        return String(nome || "projeto")
            .trim()
            .toLowerCase()
            .replace(/[^a-z0-9_-]+/g, "-")
            .replace(/^-+|-+$/g, "") || "projeto";
    }

    function obterNomeAplicacao() {
        if (!state.workspaceAplicacao) return "minha-api";
        const bloco = state.workspaceAplicacao.getAllBlocks(false).find((item) => item.type === "application_root");
        return bloco ? (bloco.getFieldValue("NOME") || "minha-api") : "minha-api";
    }

    function atualizarNomeNoCabecalho() {
        elementos.projectNameDisplay.textContent = obterNomeAplicacao();
    }

    function obterWorkspacePersonagem(personagem) {
        if (!personagem) return null;
        return state.contextoAtivo === "personagem" && personagem.id === state.activeCharacterId
            ? state.workspacePersonagem
            : null;
    }

    function obterRaiz(workspace, tipo) {
        if (!workspace) return null;
        return workspace.getAllBlocks(false).find((bloco) => bloco.type === tipo) || null;
    }

    // Bloqueia a instância inicial no workspace principal, mas não a cópia do flyout.
    function protegerRaiz(workspace, tipo, chave) {
        const raiz = obterRaiz(workspace, tipo);
        if (!raiz) return null;

        state.raizesProtegidas.set(chave, raiz.id);
        raiz.setDeletable(false);
        raiz.setMovable(false);
        raiz.contextMenu = false;
        return raiz;
    }

    // Se alguém arrastar o chapéu da categoria Início, remove a cópia e avisa.
    function verificarChapeuUnico(workspace, contexto, chave) {
        const tipoRaiz = contexto === "aplicacao" ? "application_root" : "character_root";
        const raizes = workspace.getAllBlocks(false).filter((bloco) => bloco.type === tipoRaiz);
        if (raizes.length === 0) return;

        let raizPrincipal = raizes.find((bloco) => bloco.id === state.raizesProtegidas.get(chave));
        if (!raizPrincipal) {
            raizPrincipal = raizes[0];
            protegerRaiz(workspace, tipoRaiz, chave);
        }

        raizes.filter((bloco) => bloco !== raizPrincipal).forEach((duplicado) => {
            if (state.blocosEmRemocao.has(duplicado.id)) return;
            state.blocosEmRemocao.add(duplicado.id);
            window.setTimeout(() => {
                const blocoAtual = workspace.getBlockById(duplicado.id);
                if (blocoAtual) {
                    blocoAtual.dispose(true);
                    mostrarToast("Este bloco já existe neste projeto", "warning");
                    agendarAtualizacao();
                }
                state.blocosEmRemocao.delete(duplicado.id);
            }, 0);
        });
    }

    function criarBloco(workspace, tipo, campos = {}) {
        const bloco = workspace.newBlock(tipo);
        Object.entries(campos).forEach(([campo, valor]) => {
            try {
                bloco.setFieldValue(String(valor), campo);
            } catch (erro) {
                console.warn(`Não foi possível preencher o campo ${campo} do bloco ${tipo}.`, erro);
            }
        });
        bloco.initSvg();
        bloco.render();
        return bloco;
    }

    function ligarBlocoNaEntrada(pai, nomeEntrada, filho) {
        pai.getInput(nomeEntrada).connection.connect(filho.previousConnection);
    }

    function ligarEmPilha(pai, nomeEntrada, filho, ultimoBloco) {
        if (!ultimoBloco) {
            ligarBlocoNaEntrada(pai, nomeEntrada, filho);
        } else {
            ultimoBloco.nextConnection.connect(filho.previousConnection);
        }
    }

    // O DTO consulta as colunas diretamente do workspace; o app apenas dispara a atualização.
    function sincronizarDtosComTabela(workspace, personagem) {
        if (!workspace || !personagem) return;

        const avisosRemocao = [];
        workspace.getAllBlocks(false)
            .filter((bloco) => bloco.type === "dto_block")
            .forEach((dto) => {
                if (typeof dto.sincronizarComTabelaAtual !== "function") return;
                const removidas = dto.sincronizarComTabelaAtual();
                if (removidas.length > 0) {
                    avisosRemocao.push(`${dto.getFieldValue("NOME_DTO")}: ${removidas.join(", ")}`);
                }
            });

        if (avisosRemocao.length > 0) {
            mostrarToast(`Coluna(s) marcada(s) removida(s) da Tabela e desmarcada(s) nos DTOs: ${avisosRemocao.join("; ")}.`, "warning");
        }
    }

    // Garante que toda Tabela tenha uma coluna id/inteiro como chave primária.
    // O bloco é criado automaticamente, não aparece na paleta e não pode ser removido.
    function garantirChavePrimaria(workspace) {
        if (!workspace || typeof workspace.getAllBlocks !== "function") return;
        const raiz = obterRaiz(workspace, "character_root");
        const tabela = raiz ? raiz.getInputTargetBlock("TABELA") : null;
        if (!tabela || !tabela.getInput("COLUNAS")) return;

        const primeiro = tabela.getInputTargetBlock("COLUNAS");
        if (primeiro && primeiro.type === "primary_key_column") {
            primeiro.setDeletable(false);
            primeiro.setMovable(false);
            return;
        }

        // Migra o antigo id editável criado pelas versões anteriores.
        let primeiroPreservado = primeiro;
        if (primeiroPreservado && primeiroPreservado.type === "entity_column"
            && String(primeiroPreservado.getFieldValue("NOME") || "").toLowerCase() === "id") {
            const proximo = primeiroPreservado.getNextBlock();
            if (primeiroPreservado.nextConnection && primeiroPreservado.nextConnection.isConnected()) {
                primeiroPreservado.nextConnection.disconnect();
            }
            if (primeiroPreservado.previousConnection && primeiroPreservado.previousConnection.isConnected()) {
                primeiroPreservado.previousConnection.disconnect();
            }
            primeiroPreservado.dispose(false);
            primeiroPreservado = proximo;
        }

        const estadoAnterior = state.carregando;
        state.carregando = true;
        const eventosDisponiveis = Blockly.Events && typeof Blockly.Events.disable === "function";
        if (eventosDisponiveis) Blockly.Events.disable();
        try {
            // Libera a entrada da Tabela, preservando a pilha de colunas existente.
            if (primeiroPreservado && primeiroPreservado.previousConnection
                && primeiroPreservado.previousConnection.isConnected()) {
                primeiroPreservado.previousConnection.disconnect();
            }

            const chave = workspace.newBlock("primary_key_column");
            chave.initSvg();
            tabela.getInput("COLUNAS").connection.connect(chave.previousConnection);
            if (primeiroPreservado && primeiroPreservado.previousConnection) {
                chave.nextConnection.connect(primeiroPreservado.previousConnection);
            }
            chave.setDeletable(false);
            chave.setMovable(false);
            chave.render();
            if (primeiroPreservado && typeof primeiroPreservado.render === "function") {
                primeiroPreservado.render();
            }
            tabela.render();
            raiz.render();
            if (Blockly.renderManagement && typeof Blockly.renderManagement.finishQueuedRenders === "function") {
                Blockly.renderManagement.finishQueuedRenders();
            }
        } finally {
            if (eventosDisponiveis) Blockly.Events.enable();
            state.carregando = estadoAnterior;
        }
    }

    function garantirColunasAutomaticas(workspace) {
        if (!workspace || typeof workspace.getAllBlocks !== "function") return;
        const raiz = obterRaiz(workspace, "character_root");
        const tabela = raiz ? raiz.getInputTargetBlock("TABELA") : null;
        if (!tabela || !tabela.getInput("COLUNAS")) return;

        const datasAutomaticas = tabela.getFieldValue("DATAS_AUTOMATICAS") === "TRUE";
        const exclusaoLogica = tabela.getFieldValue("EXCLUSAO_LOGICA") === "TRUE";

        const colunasManuais = [];
        const colunasAuto = [];
        let atual = tabela.getInputTargetBlock("COLUNAS");
        let ultimoBloco = null;
        while (atual) {
            ultimoBloco = atual;
            if (atual.type === "entity_column") {
                colunasManuais.push(atual);
            } else if (atual.type === "auto_column") {
                colunasAuto.push(atual);
            }
            atual = atual.getNextBlock();
        }

        const nomesManuais = new Set(colunasManuais.map((c) => String(c.getFieldValue("NOME") || "").trim()));
        const relsAtivos = typeof tabela.obterRelacionamentos === "function"
            ? tabela.obterRelacionamentos()
            : { ativo: false, lista: [] };
        const fksAtivas = new Set(
            relsAtivos.ativo
                ? relsAtivos.lista.filter((r) => r.tipo !== "muitos_para_muitos" && r.coluna_local).map((r) => r.coluna_local)
                : []
        );
        colunasManuais.forEach((col) => {
            const nomeCol = String(col.getFieldValue("NOME") || "").trim();
            const ehAtivoUsado = exclusaoLogica && nomeCol === "ativo";
            if (Boolean(col.ehExclusaoLogicaUsada) !== ehAtivoUsado) {
                col.ehExclusaoLogicaUsada = ehAtivoUsado;
                if (typeof col.atualizarIndicadores === "function") col.atualizarIndicadores();
            }
            if (col.ehFkAutomatica) {
                const aindaUsada = fksAtivas.has(nomeCol);
                col.setDeletable(!aindaUsada);
                if (!aindaUsada) {
                    col.ehFkAutomatica = false;
                    if (typeof col.atualizarIndicadores === "function") col.atualizarIndicadores();
                }
            }
        });

        const desejadas = [];
        if (datasAutomaticas) {
            if (!nomesManuais.has("criado_em")) {
                desejadas.push({ origem: "datas_automaticas", nome: "criado_em", tipo: "data_hora", padrao: null });
            }
            if (!nomesManuais.has("atualizado_em")) {
                desejadas.push({ origem: "datas_automaticas", nome: "atualizado_em", tipo: "data_hora", padrao: null });
            }
        }
        if (exclusaoLogica && !nomesManuais.has("ativo")) {
            desejadas.push({ origem: "exclusao_logica", nome: "ativo", tipo: "booleano", padrao: true });
        }

        const nomesDesejados = new Set(desejadas.map((d) => d.nome));
        const nomesAutoAtuais = new Set(colunasAuto.map((c) => c.nomeAuto));
        const precisaMudar = colunasAuto.some((c) => !nomesDesejados.has(c.nomeAuto))
            || desejadas.some((d) => !nomesAutoAtuais.has(d.nome));
        if (!precisaMudar) return;

        const estadoAnterior = state.carregando;
        state.carregando = true;
        const eventosDisponiveis = Blockly.Events && typeof Blockly.Events.disable === "function";
        if (eventosDisponiveis) Blockly.Events.disable();
        try {
            colunasAuto.forEach((bloco) => {
                if (!nomesDesejados.has(bloco.nomeAuto)) {
                    bloco.dispose(true);
                }
            });

            // Recalcula o último bloco após possíveis remoções.
            ultimoBloco = null;
            let cursor = tabela.getInputTargetBlock("COLUNAS");
            while (cursor) {
                ultimoBloco = cursor;
                cursor = cursor.getNextBlock();
            }

            desejadas.forEach((spec) => {
                if (nomesAutoAtuais.has(spec.nome)) return;
                const auto = workspace.newBlock("auto_column");
                auto.configurarAuto(spec);
                auto.initSvg();
                ligarEmPilha(tabela, "COLUNAS", auto, ultimoBloco);
                ultimoBloco = auto;
                auto.render();
            });
            tabela.render();
        } finally {
            if (eventosDisponiveis) Blockly.Events.enable();
            state.carregando = estadoAnterior;
        }
    }

    function sincronizarTodosDtos() {
        const personagemAtivo = obterPersonagemAtivo();
        if (state.contextoAtivo === "personagem" && personagemAtivo && state.workspacePersonagem) {
            garantirChavePrimaria(state.workspacePersonagem);
            garantirColunasAutomaticas(state.workspacePersonagem);
            sincronizarDtosComTabela(state.workspacePersonagem, personagemAtivo);
        }
    }

    // ---------------------------------------------------------------------
    // Criação e configuração dos workspaces
    // ---------------------------------------------------------------------

    function criarWorkspace(chave, contexto, dadosSalvos = null) {
        const container = document.createElement("div");
        container.className = "workspace-canvas";
        container.id = `workspace-${normalizarNomeArquivo(chave)}`;

        // O Blockly mede o contêiner durante o inject(). Ele precisa estar visível.
        state.containers.forEach((outroContainer) => outroContainer.classList.remove("is-active"));
        elementos.stage.appendChild(container);
        state.containers.set(chave, container);
        container.classList.add("is-active");
        container.getBoundingClientRect(); // força o cálculo do layout antes do Blockly.inject().

        const workspace = Blockly.inject(container, {
            toolbox: window.FastAPIBlocksToolboxes[contexto],
            toolboxPosition: Blockly.TOOLBOX_AT_LEFT,
            horizontalLayout: false,
            renderer: "zelos",
            trashcan: true,
            grid: {
                spacing: 20,
                length: 3,
                colour: "#e2e8f0",
                snap: false
            },
            zoom: {
                controls: true,
                wheel: true,
                startScale: 0.92,
                maxScale: 1.45,
                minScale: 0.55,
                scaleSpeed: 1.12
            },
            move: {
                scrollbars: true,
                drag: true,
                wheel: true
            }
        });

        // Restaura blocos e posições do arquivo, quando existirem.
        if (dadosSalvos) {
            Blockly.serialization.workspaces.load(dadosSalvos, workspace);
        }

        protegerRaiz(
            workspace,
            contexto === "aplicacao" ? "application_root" : "character_root",
            chave
        );
        if (contexto === "personagem") {
            garantirChavePrimaria(workspace);
            garantirColunasAutomaticas(workspace);
        }

        workspace.addChangeListener((evento) => {
            if (state.carregando || (evento && evento.isUiEvent)) return;

            verificarChapeuUnico(workspace, contexto, chave);

            if (contexto === "aplicacao") {
                verificarItensRepetidos(workspace, "dependencies_container", "PACOTES", "package_item", "PACOTE", "pacote");
            } else {
                const personagemAtivo = obterPersonagemAtivo();
                garantirChavePrimaria(workspace);
                garantirColunasAutomaticas(workspace);
                verificarPrefixoUnico(workspace);
                if (personagemAtivo) {
                    sincronizarDtosComTabela(workspace, personagemAtivo);
                    salvarEstadoPersonagemAtivo();
                }
                verificarConsultasRepetidasEmRotas(workspace);
            }

            agendarAtualizacao();
        });

        verificarChapeuUnico(workspace, contexto, chave);
        return workspace;
    }

    function criarAplicacaoPadrao(workspace) {
        const existente = obterRaiz(workspace, "application_root");
        if (existente) {
            protegerRaiz(workspace, "application_root", "aplicacao");
            return;
        }
        const aplicacao = criarBloco(workspace, "application_root", { NOME: "minha-api" });
        protegerRaiz(workspace, "application_root", "aplicacao");
        aplicacao.moveBy(45, 38);
    }

    function criarPersonagemPadrao(workspace, nome) {
        const raizExistente = obterRaiz(workspace, "character_root");
        if (raizExistente) {
            const chaveExistente = encontrarChaveWorkspace(workspace);
            if (chaveExistente) protegerRaiz(workspace, "character_root", chaveExistente);
            return;
        }

        const raiz = criarBloco(workspace, "character_root", {
            NOME_PERSONAGEM: `Personagem: ${nome}`
        });
        const tabela = workspace.newBlock("entity_table");
        tabela.setFieldValue(nome.toLowerCase(), "NOME");
        tabela.initSvg();

        ligarBlocoNaEntrada(raiz, "TABELA", tabela);
        garantirChavePrimaria(workspace);

        const prefixo = workspace.newBlock("route_prefix");
        prefixo.setFieldValue(`/${nome.toLowerCase()}`, "PREFIXO");
        prefixo.initSvg();
        ligarBlocoNaEntrada(raiz, "PREFIXO", prefixo);
        prefixo.render();

        tabela.render();
        raiz.render();
        const chaveWorkspace = encontrarChaveWorkspace(workspace) || "personagem";
        protegerRaiz(workspace, "character_root", chaveWorkspace);
        raiz.moveBy(45, 38);
    }

    function encontrarChaveWorkspace(workspace) {
        if (workspace === state.workspaceAplicacao) return "aplicacao";
        if (workspace === state.workspacePersonagem) return "personagem";
        return null;
    }

    function garantirRaizAplicacao(workspace) {
        if (!obterRaiz(workspace, "application_root")) {
            criarAplicacaoPadrao(workspace);
        } else {
            protegerRaiz(workspace, "application_root", "aplicacao");
        }
    }

    function garantirWorkspacePersonagemUnico() {
        if (!state.workspacePersonagem) {
            state.workspacePersonagem = criarWorkspace("personagem", "personagem");
        }
        return state.workspacePersonagem;
    }

    function carregarPersonagemNoWorkspace(personagem) {
        if (!personagem) return;
        const workspace = garantirWorkspacePersonagemUnico();
        const eventosDisponiveis = Blockly.Events && typeof Blockly.Events.disable === "function";
        state.carregando = true;
        if (eventosDisponiveis) Blockly.Events.disable();
        try {
            workspace.clear();
            state.raizesProtegidas.delete("personagem");
            state.nomePersonagemEmCriacao = personagem.nome;
            if (!personagem.dados) {
                personagem.dados = garantirDadosPadraoPersonagem(personagem.nome);
            }
            renderizarDadosPersonagemNoWorkspace(workspace, personagem, personagem.dados);
            const layoutSalvo = state.layout && state.layout.personagens
                ? state.layout.personagens[personagem.nome]
                : null;
            aplicarLayoutPersonagem(workspace, layoutSalvo);
            protegerRaiz(workspace, "character_root", "personagem");
            garantirChavePrimaria(workspace);
            garantirColunasAutomaticas(workspace);
            const raiz = obterRaiz(workspace, "character_root");
            const tabela = raiz ? raiz.getInputTargetBlock("TABELA") : null;
            if (tabela && typeof tabela.atualizarRelacionamentosUI === "function") {
                tabela.atualizarRelacionamentosUI();
            }
            sincronizarDtosComTabela(workspace, personagem);
        } finally {
            state.nomePersonagemEmCriacao = null;
            if (eventosDisponiveis) Blockly.Events.enable();
            state.carregando = false;
        }
    }

    function criarPersonagem(nome, opcoes = {}) {
        const dadosIniciais = opcoes.dados || garantirDadosPadraoPersonagem(nome);
        const personagem = {
            id: opcoes.id || gerarId(),
            nome,
            dados: dadosIniciais
        };

        state.personagens.push(personagem);
        state.contadorPersonagens += 1;
        return personagem;
    }

    // ---------------------------------------------------------------------
    // Proteção contra itens repetidos
    // ---------------------------------------------------------------------

    function verificarPrefixoUnico(workspace) {
        const prefixos = workspace.getAllBlocks(false).filter((bloco) => bloco.type === "route_prefix");
        if (prefixos.length <= 1) return;

        const raiz = obterRaiz(workspace, "character_root");
        const conectado = raiz ? raiz.getInputTargetBlock("PREFIXO") : null;
        const principal = conectado || prefixos[0];

        prefixos.filter((bloco) => bloco !== principal).forEach((duplicado) => {
            if (state.blocosEmRemocao.has(duplicado.id)) return;
            state.blocosEmRemocao.add(duplicado.id);
            window.setTimeout(() => {
                const atual = workspace.getBlockById(duplicado.id);
                if (atual) {
                    atual.dispose(true);
                    mostrarToast("Cada personagem pode ter apenas um bloco Prefixo.", "warning");
                    agendarAtualizacao();
                }
                state.blocosEmRemocao.delete(duplicado.id);
            }, 0);
        });
    }

    function verificarItensRepetidos(workspace, tipoPai, nomeEntrada, tipoFilho, nomeCampo, descricao) {
        const pai = obterRaizOuBloco(workspace, tipoPai);
        if (!pai) return;

        const nomes = new Set();
        let atual = pai.getInputTargetBlock(nomeEntrada);

        while (atual) {
            if (atual.type === tipoFilho) {
                const valor = atual.getFieldValue(nomeCampo);
                if (nomes.has(valor)) {
                    const blocoDuplicado = atual;
                    if (!state.blocosEmRemocao.has(blocoDuplicado.id)) {
                        state.blocosEmRemocao.add(blocoDuplicado.id);
                        window.setTimeout(() => {
                            const blocoAtual = workspace.getBlockById(blocoDuplicado.id);
                            if (blocoAtual) {
                                blocoAtual.dispose(true);
                                const artigo = descricao === "consulta" ? "A consulta" : "O pacote";
                                mostrarToast(`${artigo} "${valor}" já existe. O bloco repetido foi removido.`, "warning");
                            }
                            state.blocosEmRemocao.delete(blocoDuplicado.id);
                        }, 0);
                    }
                    return;
                }
                nomes.add(valor);
            }
            atual = atual.getNextBlock();
        }
    }

    function obterRaizOuBloco(workspace, tipo) {
        if (!workspace) return null;
        return workspace.getAllBlocks(false).find((bloco) => bloco.type === tipo) || null;
    }

    // Verifica ações duplicadas agora que cada Consulta fica dentro de Função e Rota.
    function verificarConsultasRepetidasEmRotas(workspace) {
        const raiz = obterRaizOuBloco(workspace, "character_root");
        if (!raiz) return;

        const acoes = new Set();
        let rota = raiz.getInputTargetBlock("ROTAS");

        while (rota) {
            const funcao = rota.getInputTargetBlock("FUNCAO");
            const consulta = funcao ? funcao.getInputTargetBlock("CONSULTA") : null;
            if (consulta && consulta.type === "repository_query") {
                const acao = consulta.getFieldValue("ACAO");
                if (acoes.has(acao)) {
                    const consultaDuplicada = consulta;
                    if (!state.blocosEmRemocao.has(consultaDuplicada.id)) {
                        state.blocosEmRemocao.add(consultaDuplicada.id);
                        window.setTimeout(() => {
                            const blocoAtual = workspace.getBlockById(consultaDuplicada.id);
                            if (blocoAtual) {
                                blocoAtual.dispose(true);
                                mostrarToast(`A consulta "${acao}" já existe neste personagem. O bloco repetido foi removido.`, "warning");
                            }
                            state.blocosEmRemocao.delete(consultaDuplicada.id);
                        }, 0);
                    }
                    return;
                }
                acoes.add(acao);
            }
            rota = rota.getNextBlock();
        }
    }

    // ---------------------------------------------------------------------
    // Seleção e cartões de personagem
    // ---------------------------------------------------------------------

    function contarRotas(personagem) {
        if (state.contextoAtivo === "personagem" && personagem.id === state.activeCharacterId && state.workspacePersonagem) {
            const raiz = obterRaiz(state.workspacePersonagem, "character_root");
            let atual = raiz ? raiz.getInputTargetBlock("ROTAS") : null;
            let quantidade = 0;
            while (atual) {
                if (atual.type === "api_route") quantidade += 1;
                atual = atual.getNextBlock();
            }
            return quantidade;
        }
        const rotas = personagem && personagem.dados && Array.isArray(personagem.dados.rotas)
            ? personagem.dados.rotas
            : [];
        return rotas.length;
    }

    function criarCartao(nome, meta, icone, classe, ativo, valido, aoClicar, aoRenomear) {
        const cartao = document.createElement("button");
        cartao.type = "button";
        cartao.className = `character-card ${classe || ""}${ativo ? " is-active" : ""}`;
        cartao.title = aoRenomear ? "Clique para selecionar. Duplo clique para renomear." : "Configurações gerais da aplicação";

        const avatar = document.createElement("span");
        avatar.className = "character-avatar";
        avatar.innerHTML = icone;

        const copia = document.createElement("span");
        copia.className = "character-card-copy";

        const titulo = document.createElement("span");
        titulo.className = "character-card-name";
        titulo.textContent = nome;

        const detalhe = document.createElement("span");
        detalhe.className = "character-card-meta";
        detalhe.textContent = meta;

        const status = document.createElement("span");
        status.className = `card-status${valido ? " is-valid" : ""}`;
        status.title = valido ? "Estrutura básica válida" : "Há validações pendentes";

        copia.append(titulo, detalhe);
        cartao.append(avatar, copia, status);
        cartao.addEventListener("click", aoClicar);
        if (aoRenomear) {
            cartao.addEventListener("dblclick", (evento) => {
                evento.preventDefault();
                evento.stopPropagation();
                aoRenomear();
            });
        }
        return cartao;
    }

    function renderizarPersonagens(erros = []) {
        elementos.characterList.replaceChildren();

        const errosAplicacao = erros.some((erro) => !erro.mensagem.toLowerCase().includes("personagem \""));
        const aplicacaoValida = !errosAplicacao;
        const cartaoAplicacao = criarCartao(
            "Aplicação",
            "Configuração do projeto",
            ICONE_APLICACAO,
            "is-application",
            state.contextoAtivo === "aplicacao",
            aplicacaoValida,
            () => ativarContexto("aplicacao"),
            null
        );
        elementos.characterList.appendChild(cartaoAplicacao);

        state.personagens.forEach((personagem) => {
            const quantidadeRotas = contarRotas(personagem);
            const referenciaPersonagem = `personagem "${personagem.nome.toLowerCase()}"`;
            const errosDoPersonagem = erros.filter((erro) => erro.mensagem.toLowerCase().includes(referenciaPersonagem));
            const temTabela = personagem.id === state.activeCharacterId && state.workspacePersonagem
                ? state.workspacePersonagem.getAllBlocks(false).some((bloco) => bloco.type === "entity_table")
                : Boolean(personagem.dados && personagem.dados.tabela && personagem.dados.tabela.nome);
            const valido = Boolean(temTabela && errosDoPersonagem.length === 0);
            const cartao = criarCartao(
                personagem.nome,
                `${quantidadeRotas} ${quantidadeRotas === 1 ? "rota" : "rotas"}`,
                ICONE_PERSONAGEM,
                "is-character",
                state.contextoAtivo === "personagem" && state.activeCharacterId === personagem.id,
                valido,
                () => ativarContexto("personagem", personagem.id),
                () => renomearPersonagem(personagem.id)
            );
            elementos.characterList.appendChild(cartao);
        });
    }

    function ativarContexto(tipo, personagemId = null) {
        // 3a. Salva o estado do personagem atual antes de trocar.
        if (state.contextoAtivo === "personagem" && state.activeCharacterId) {
            salvarEstadoPersonagemAtivo();
        }

        let workspace;
        let chave;

        if (tipo === "aplicacao") {
            workspace = state.workspaceAplicacao;
            chave = "aplicacao";
            state.contextoAtivo = "aplicacao";
            state.activeCharacterId = null;
            elementos.contextTitle.textContent = "Aplicação";
            elementos.contextIcon.classList.remove("is-character");
            elementos.contextIcon.innerHTML = ICONE_APLICACAO;
            elementos.workspaceHint.textContent = "Configure nome, dependências e banco de dados do projeto.";
        } else {
            const personagem = state.personagens.find((item) => item.id === personagemId);
            if (!personagem) return;
            // 3b. Atualiza activeCharacterId antes de recarregar o workspace.
            state.contextoAtivo = "personagem";
            state.activeCharacterId = personagem.id;
            workspace = garantirWorkspacePersonagemUnico();
            chave = "personagem";
            elementos.contextTitle.textContent = `Personagem: ${personagem.nome}`;
            elementos.contextIcon.classList.add("is-character");
            elementos.contextIcon.innerHTML = ICONE_PERSONAGEM;
            elementos.workspaceHint.textContent = "Organize a tabela, os DTOs, as rotas e as consultas deste personagem.";
        }

        if (!workspace) return;

        if (typeof Blockly.hideChaff === "function") {
            Blockly.hideChaff();
        }

        // 3d. Atualiza o destaque do menu lateral imediatamente a partir de activeCharacterId.
        renderizarPersonagens();

        state.containers.forEach((container) => container.classList.remove("is-active"));
        const container = state.containers.get(chave);
        if (container) {
            container.classList.add("is-active");
            container.getBoundingClientRect();
        }

        state.workspaceAtivo = workspace;
        state.chaveWorkspaceAtivo = chave;

        // 3c. Limpa o workspace e recarrega apenas os blocos do novo personagem a partir do estado.
        if (tipo === "personagem") {
            const personagem = obterPersonagemAtivo();
            carregarPersonagemNoWorkspace(personagem);
        }

        // O SVG é redimensionado sempre que o editor é exibido ou recebe outro personagem.
        window.requestAnimationFrame(() => {
            if (container && container.classList.contains("is-active")) {
                Blockly.svgResize(workspace);
                if (Blockly.renderManagement && typeof Blockly.renderManagement.finishQueuedRenders === "function") {
                    Blockly.renderManagement.finishQueuedRenders();
                }
            }
        });

        atualizarValidacao();
        atualizarNomeNoCabecalho();
    }

    function nomeUnico(nome, ignorarId = null) {
        const normalizado = nome.trim().toLowerCase();
        return !state.personagens.some((item) => item.id !== ignorarId && item.nome.toLowerCase() === normalizado);
    }

    function adicionarPersonagem() {
        const sugestao = `personagem_${state.personagens.length + 1}`;
        const nomeInformado = window.prompt("Nome do novo personagem:", sugestao);
        if (nomeInformado === null) return;

        const nome = nomeInformado.trim().toLowerCase();
        if (!/^[a-z][a-z0-9_]*$/.test(nome)) {
            mostrarToast("Use um nome começando com letra minúscula e contendo apenas letras, números e underscore.", "error");
            return;
        }
        if (!nomeUnico(nome)) {
            mostrarToast("Já existe um personagem com esse nome.", "error");
            return;
        }

        const personagem = criarPersonagem(nome);
        ativarContexto("personagem", personagem.id);
        agendarAtualizacao();
        mostrarToast(`Personagem "${nome}" criado com uma Tabela e a coluna id.`, "success");
    }

    function renomearPersonagem(id) {
        const personagem = state.personagens.find((item) => item.id === id);
        if (!personagem) return;

        const nomeInformado = window.prompt("Novo nome do personagem:", personagem.nome);
        if (nomeInformado === null) return;

        const nome = nomeInformado.trim().toLowerCase();
        if (!/^[a-z][a-z0-9_]*$/.test(nome)) {
            mostrarToast("Use um nome começando com letra minúscula e contendo apenas letras, números e underscore.", "error");
            return;
        }
        if (!nomeUnico(nome, personagem.id)) {
            mostrarToast("Já existe um personagem com esse nome.", "error");
            return;
        }

        const nomeAnterior = personagem.nome;
        personagem.nome = nome;
        if (state.layout && state.layout.personagens && Object.prototype.hasOwnProperty.call(state.layout.personagens, nomeAnterior)) {
            state.layout.personagens[nome] = state.layout.personagens[nomeAnterior];
            delete state.layout.personagens[nomeAnterior];
        }
        if (personagem.dados) {
            personagem.dados.nome = nome;
            if (personagem.dados.tabela && personagem.dados.tabela.nome === nomeAnterior) {
                personagem.dados.tabela.nome = nome;
            }
            if (personagem.dados.prefixo === `/${nomeAnterior}`) {
                personagem.dados.prefixo = `/${nome}`;
            }
        }

        if (state.contextoAtivo === "personagem" && state.activeCharacterId === personagem.id && state.workspacePersonagem) {
            const raiz = obterRaiz(state.workspacePersonagem, "character_root");
            const tabela = raiz ? raiz.getInputTargetBlock("TABELA") : null;
            const blocoPrefixo = raiz ? raiz.getInputTargetBlock("PREFIXO") : null;
            if (raiz) {
                raiz.setFieldValue(`Personagem: ${nome}`, "NOME_PERSONAGEM");
            }
            if (tabela && tabela.getFieldValue("NOME") === nomeAnterior) {
                tabela.setFieldValue(nome, "NOME");
            }
            if (blocoPrefixo && blocoPrefixo.getFieldValue("PREFIXO") === `/${nomeAnterior}`) {
                blocoPrefixo.setFieldValue(`/${nome}`, "PREFIXO");
            }
            sincronizarDtosComTabela(state.workspacePersonagem, personagem);
            salvarEstadoPersonagemAtivo();
        }

        renderizarPersonagens();
        agendarAtualizacao();
        mostrarToast(`Personagem renomeado para "${nome}".`, "success");
    }

    function removerPersonagem(id) {
        const indice = state.personagens.findIndex((item) => item.id === id);
        if (indice < 0) return;
        const [removido] = state.personagens.splice(indice, 1);
        if (removido && state.layout && state.layout.personagens) {
            delete state.layout.personagens[removido.nome];
        }
        if (state.activeCharacterId === id) {
            ativarContexto("aplicacao");
        } else {
            renderizarPersonagens();
            agendarAtualizacao();
        }
    }
    void removerPersonagem;

    // ---------------------------------------------------------------------
    // Validação e atualização da interface
    // ---------------------------------------------------------------------

    function obterPersonagensParaGeracao() {
        return state.personagens.map((personagem) => ({
            id: personagem.id,
            nome: personagem.nome,
            workspace: state.contextoAtivo === "personagem" && personagem.id === state.activeCharacterId
                ? state.workspacePersonagem
                : null,
            dados: personagem.dados
        }));
    }

    function resultadoGeracao(marcarErros = true) {
        const personagemAtivo = obterPersonagemAtivo();
        if (state.contextoAtivo === "personagem" && personagemAtivo && state.workspacePersonagem) {
            garantirChavePrimaria(state.workspacePersonagem);
            garantirColunasAutomaticas(state.workspacePersonagem);
            sincronizarDtosComTabela(state.workspacePersonagem, personagemAtivo);
            salvarEstadoPersonagemAtivo();
        }

        return window.ProjectGenerator.gerar({
            workspaceAplicacao: state.workspaceAplicacao,
            personagens: obterPersonagensParaGeracao(),
            marcarErros
        });
    }

    function atualizarValidacao() {
        if (!window.ProjectGenerator || !state.workspaceAplicacao) return;

        const resultado = resultadoGeracao(true);
        const erros = resultado.erros || [];
        const avisos = resultado.avisos || [];
        const temErros = erros.length > 0;
        state.temErrosGeracao = temErros;
        const temAvisos = avisos.length > 0;
        const itensValidacao = erros.concat(avisos);

        elementos.validationArea.classList.toggle("is-valid", !temErros && !temAvisos);
        elementos.validationArea.classList.toggle("has-errors", temErros);
        elementos.validationArea.classList.toggle("has-warnings", !temErros && temAvisos);

        elementos.validationTitle.textContent = temErros
            ? "Corrija os erros antes de gerar"
            : temAvisos
                ? "Há recomendações para revisar"
                : "Estrutura válida";
        elementos.validationMessage.textContent = temErros
            ? "Os erros abaixo precisam ser corrigidos antes da geração local."
            : temAvisos
                ? "Os avisos são recomendações e não impedem a geração do projeto."
                : "Aplicação, banco e personagens estão prontos para gerar o projeto.";

        if (temErros || temAvisos) {
            const partes = [];
            if (temErros) partes.push(`${erros.length} ${erros.length === 1 ? "erro" : "erros"}`);
            if (temAvisos) partes.push(`${avisos.length} ${avisos.length === 1 ? "aviso" : "avisos"}`);
            elementos.validationCount.textContent = partes.join(" · ");
        } else {
            elementos.validationCount.textContent = "Sem erros";
        }

        elementos.validationList.replaceChildren();
        itensValidacao.forEach((itemValidacao) => {
            const item = document.createElement("li");
            item.textContent = itemValidacao.mensagem;
            if (itemValidacao.nivel === "warning") item.classList.add("is-warning");
            item.title = "Clique para ir até o bloco correspondente";
            item.addEventListener("click", () => focarItemValidacao(itemValidacao));
            elementos.validationList.appendChild(item);
        });

        // Avisos são informativos; somente erros bloqueiam a geração local.
        elementos.downloadZipButton.disabled = temErros;
        elementos.copyApiButton.disabled = temErros;
        elementos.downloadZipButton.title = temErros ? "corrija os erros antes de gerar" : "Gerar e baixar o projeto em ZIP";
        elementos.copyApiButton.title = temErros ? "corrija os erros antes de gerar" : "Copiar a documentação API.md";
        if (state.abaPrevia === "api") elementos.copyJsonButton.disabled = temErros;
        atualizarNomeNoCabecalho();
        renderizarPersonagens(itensValidacao);
        agendarAtualizacaoJson(resultado.payload);
        if (state.abaPrevia === "api") agendarAtualizacaoApi(resultado.payload, temErros);
    }

    function focarItemValidacao(itemValidacao) {
        if (!itemValidacao) return;
        const msg = String(itemValidacao.mensagem || "");
        const match = msg.match(/personagem\s+"([^"]+)"/i);
        if (match) {
            const nomeAlvo = match[1].toLowerCase();
            const pers = state.personagens.find((p) => p.nome.toLowerCase() === nomeAlvo);
            if (pers && (state.contextoAtivo !== "personagem" || state.activeCharacterId !== pers.id)) {
                ativarContexto("personagem", pers.id);
            }
        } else if (state.contextoAtivo !== "aplicacao") {
            ativarContexto("aplicacao");
        }

        if (itemValidacao.blocoId) {
            window.requestAnimationFrame(() => {
                const ws = state.workspaceAtivo;
                if (!ws) return;
                const bloco = ws.getBlockById(itemValidacao.blocoId);
                if (!bloco) return;
                if (typeof ws.centerOnBlock === "function") {
                    ws.centerOnBlock(bloco.id);
                }
                if (typeof bloco.select === "function") {
                    bloco.select();
                }
            });
        }
    }

    function atualizarPainelJson(payloadPronto = null) {
        if (!elementos.jsonPreview) return;
        let payload = payloadPronto;
        if (!payload) {
            const resultado = resultadoGeracao(false);
            payload = resultado.payload;
        }
        elementos.jsonPreview.value = JSON.stringify(payload, null, 2);
    }

    function agendarAtualizacaoJson(payloadPronto = null) {
        window.clearTimeout(state.temporizadorJson);
        state.temporizadorJson = window.setTimeout(() => {
            atualizarPainelJson(payloadPronto);
        }, DEBOUNCE_JSON_MS);
    }

    function atualizarPainelApi(payloadPronto = null, temErrosConhecidos = false) {
        if (!elementos.apiPreview) return;
        const resultado = payloadPronto ? { payload: payloadPronto, erros: temErrosConhecidos ? [true] : [] } : resultadoGeracao(false);
        if ((resultado.erros || []).length > 0) {
            elementos.apiPreview.value = "Corrija os erros de validação antes de pré-visualizar o API.md.";
            return;
        }
        try {
            elementos.apiPreview.value = gerarArquivosProjeto(resultado.payload)["API.md"] || "";
        } catch (erro) {
            console.error("Não foi possível gerar a pré-visualização do API.md:", erro);
            elementos.apiPreview.value = "Não foi possível gerar o API.md. Corrija os erros de validação e tente novamente.";
        }
    }

    function agendarAtualizacaoApi(payloadPronto = null, temErrosConhecidos = false) {
        window.clearTimeout(state.temporizadorJson);
        state.temporizadorJson = window.setTimeout(() => {
            atualizarPainelApi(payloadPronto, temErrosConhecidos);
        }, DEBOUNCE_JSON_MS);
    }

    function selecionarAbaPrevia(aba) {
        const mostrarApi = aba === "api";
        state.abaPrevia = mostrarApi ? "api" : "json";
        elementos.jsonPreview.hidden = mostrarApi;
        elementos.apiPreview.hidden = !mostrarApi;
        elementos.jsonTabButton.classList.toggle("is-active", !mostrarApi);
        elementos.apiTabButton.classList.toggle("is-active", mostrarApi);
        elementos.jsonTabButton.setAttribute("aria-selected", mostrarApi ? "false" : "true");
        elementos.apiTabButton.setAttribute("aria-selected", mostrarApi ? "true" : "false");
        elementos.copyJsonButton.textContent = mostrarApi ? "Copiar API.md" : "Copiar";
        elementos.copyJsonButton.disabled = mostrarApi && state.temErrosGeracao;
        if (mostrarApi) atualizarPainelApi();
        else atualizarPainelJson();
    }

    function togglePainelJson() {
        if (!elementos.jsonPanel || !elementos.toggleJsonButton) return;
        const vaiAbrir = elementos.jsonPanel.hidden;
        elementos.jsonPanel.hidden = !vaiAbrir;
        elementos.toggleJsonButton.setAttribute("aria-expanded", vaiAbrir ? "true" : "false");
        elementos.toggleJsonButton.classList.toggle("is-active", vaiAbrir);
        if (vaiAbrir) {
            selecionarAbaPrevia(state.abaPrevia);
        }
        window.requestAnimationFrame(() => {
            if (state.workspaceAtivo) Blockly.svgResize(state.workspaceAtivo);
        });
    }

    async function copiarJsonContrato() {
        if (!elementos.jsonPreview) return;
        atualizarPainelJson();
        const texto = elementos.jsonPreview.value || "";
        try {
            if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
                await navigator.clipboard.writeText(texto);
            } else {
                elementos.jsonPreview.focus();
                elementos.jsonPreview.select();
                document.execCommand("copy");
            }
            mostrarToast("JSON do contrato copiado.", "success");
        } catch (erro) {
            console.error("Não foi possível copiar o JSON:", erro);
            mostrarToast("Não foi possível copiar o JSON automaticamente.", "error");
        }
    }

    function exibirApiParaCopiaManual(texto) {
        if (elementos.jsonPanel.hidden) togglePainelJson();
        selecionarAbaPrevia("api");
        elementos.apiPreview.value = texto;
        elementos.apiPreview.focus();
        elementos.apiPreview.select();
    }

    function obterMapaDeArquivos() {
        const resultado = resultadoGeracao(true);
        if (resultado.erros.length > 0) {
            atualizarValidacao();
            throw new Error("Corrija a lista de erros antes de gerar o projeto.");
        }
        return { mapa: gerarArquivosProjeto(resultado.payload), contrato: resultado.payload };
    }

    async function copiarApiMd() {
        let textoApi;
        try {
            const projeto = obterMapaDeArquivos();
            textoApi = projeto.mapa["API.md"] || "";
            if (!navigator.clipboard || typeof navigator.clipboard.writeText !== "function") {
                throw new Error("A área de transferência não está disponível.");
            }
            await navigator.clipboard.writeText(textoApi);
            if (state.abaPrevia === "api") elementos.apiPreview.value = textoApi;
            mostrarToast("API.md copiado.", "success", 2000);
        } catch (erro) {
            if (!textoApi) {
                console.error("Não foi possível gerar o API.md:", erro);
                mostrarToast(erro.message || "Não foi possível gerar o API.md.", "error");
                return;
            }
            console.warn("Não foi possível copiar o API.md automaticamente:", erro);
            exibirApiParaCopiaManual(textoApi);
            mostrarToast("Copie o texto do API.md na caixa aberta.", "warning", 2000);
        }
    }

    function agendarAtualizacao() {
        if (state.carregando) return;
        window.clearTimeout(state.temporizadorValidacao);
        state.temporizadorValidacao = window.setTimeout(() => {
            atualizarValidacao();
            agendarPersistencia();
        }, 120);
    }

    // ---------------------------------------------------------------------
    // Serialização, persistência e arquivos JSON
    // ---------------------------------------------------------------------

    function montarArquivoProjeto() {
        capturarLayoutAplicacao();
        const personagemAtivo = obterPersonagemAtivo();
        if (state.contextoAtivo === "personagem" && personagemAtivo && state.workspacePersonagem) {
            capturarLayoutPersonagem(personagemAtivo, state.workspacePersonagem);
        }
        const resultado = resultadoGeracao(false);
        return {
            formato_arquivo: FORMATO_ARQUIVO,
            contrato: resultado.payload,
            layout: {
                aplicacao: { ...(state.layout.aplicacao || {}) },
                personagens: JSON.parse(JSON.stringify(state.layout.personagens || {}))
            }
        };
    }

    function salvarNoLocalStorage() {
        if (state.reiniciando) return;
        try {
            const arquivo = montarArquivoProjeto();
            localStorage.setItem(CHAVE_LOCAL_STORAGE, JSON.stringify(arquivo));
            elementos.storageStatusDot.classList.remove("is-error");
            elementos.storageStatusText.textContent = "Salvamento local ativado";
        } catch (erro) {
            console.error("Erro ao salvar no localStorage:", erro);
            elementos.storageStatusDot.classList.add("is-error");
            elementos.storageStatusText.textContent = "Falha no salvamento local";
        }
    }

    function agendarPersistencia() {
        if (state.carregando || state.reiniciando) return;
        window.clearTimeout(state.temporizadorPersistencia);
        state.temporizadorPersistencia = window.setTimeout(salvarNoLocalStorage, DEBOUNCE_PERSISTENCIA_MS);
    }

    function salvarArquivoJSON() {
        try {
            const arquivo = montarArquivoProjeto();
            const conteudo = JSON.stringify(arquivo, null, 2);
            const blob = new Blob([conteudo], { type: "application/json;charset=utf-8" });
            baixarArquivo(blob, `${normalizarNomeArquivo(obterNomeAplicacao())}.json`);
            mostrarToast("Arquivo JSON salvo com os dados e as posições dos blocos.", "success");
        } catch (erro) {
            console.error("Erro ao salvar o projeto:", erro);
            mostrarToast("Não foi possível salvar o arquivo JSON.", "error");
        }
    }

    function limparWorkspaces() {
        if (state.workspaceAplicacao) {
            state.workspaceAplicacao.dispose();
            state.workspaceAplicacao = null;
        }
        if (state.workspacePersonagem) {
            state.workspacePersonagem.dispose();
            state.workspacePersonagem = null;
        }
        state.containers.forEach((container) => container.remove());
        state.containers.clear();
        state.raizesProtegidas.clear();
        state.workspaceAtivo = null;
        state.chaveWorkspaceAtivo = null;
        state.activeCharacterId = null;
        state.personagens = [];
        state.layout = { aplicacao: {}, personagens: {} };
    }

    function restaurarEncaixeDTO(workspace, rota, personagem, nomeEntrada, dadosDTO) {
        const ehEntrada = nomeEntrada === "ENTRADA";
        if (dadosDTO && typeof dadosDTO === "object" && Array.isArray(dadosDTO.campos)) {
            const dto = workspace.newBlock("dto_block");
            dto.initSvg();
            ligarBlocoNaEntrada(rota, nomeEntrada, dto);

            // O DTO lê a Tabela diretamente do workspace depois de ser encaixado.
            dto.sincronizarComTabelaAtual();
            dto.definirCamposSelecionados(dadosDTO.campos);
            if (!ehEntrada && typeof dadosDTO.lista === "boolean" && typeof dto.definirRetornaLista === "function") {
                dto.definirRetornaLista(dadosDTO.lista);
            }
            dto.render();
            return;
        }

        // No contrato, null representa explicitamente ausência de entrada ou saída.
        const tipoAusencia = ehEntrada ? "no_entry_block" : "no_output_block";
        const ausente = workspace.newBlock(tipoAusencia);
        ausente.initSvg();
        ligarBlocoNaEntrada(rota, nomeEntrada, ausente);
        ausente.render();
    }

    function migrarDadosPersonagemContrato(item, nome) {
        const tabelaDados = item && item.tabela ? { ...item.tabela } : {
            nome,
            datas_automaticas: false,
            exclusao_logica: false,
            colunas: [
                { nome: "id", tipo: "inteiro", obrigatorio: true, unico: true, valor_padrao: null, tamanho_maximo: null, chave_primaria: true }
            ],
            relacionamentos: { ativo: false, lista: [] }
        };

        const colunas = Array.isArray(tabelaDados.colunas) ? tabelaDados.colunas.map((c) => ({ ...c })) : [];
        let relacionamentos = tabelaDados.relacionamentos && typeof tabelaDados.relacionamentos === "object"
            ? {
                ativo: Boolean(tabelaDados.relacionamentos.ativo),
                lista: Array.isArray(tabelaDados.relacionamentos.lista)
                    ? tabelaDados.relacionamentos.lista.map((r) => ({ ...r }))
                    : []
            }
            : { ativo: false, lista: [] };

        if (!tabelaDados.relacionamentos) {
            const relacoesAntigas = Array.isArray(tabelaDados.relacoes)
                ? tabelaDados.relacoes
                : (Array.isArray(item && item.relacoes) ? item.relacoes : []);
            if (relacoesAntigas.length > 0) {
                const convertidos = [];
                let descartou = false;
                relacoesAntigas.forEach((relAntiga) => {
                    if (!relAntiga || !relAntiga.alvo) {
                        descartou = true;
                        return;
                    }
                    if (relAntiga.tipo === "tem_muitos") return;
                    if (relAntiga.tipo === "muitos_para_muitos") {
                        convertidos.push({
                            coluna_local: "id",
                            tabela_alvo: String(relAntiga.alvo),
                            coluna_alvo: "id",
                            tipo: "muitos_para_muitos"
                        });
                        return;
                    }
                    if (relAntiga.tipo === "pertence_a") {
                        const nomeFk = `${relAntiga.alvo}_id`;
                        if (!colunas.some((c) => c.nome === nomeFk)) {
                            colunas.push({
                                nome: nomeFk,
                                tipo: "inteiro",
                                obrigatorio: false,
                                unico: false,
                                valor_padrao: null,
                                tamanho_maximo: null,
                                ehFkAutomatica: true
                            });
                        }
                        convertidos.push({
                            coluna_local: nomeFk,
                            tabela_alvo: String(relAntiga.alvo),
                            coluna_alvo: "id",
                            tipo: "um_para_muitos"
                        });
                        return;
                    }
                    descartou = true;
                });
                relacionamentos = { ativo: convertidos.length > 0, lista: convertidos };
                if (descartou) {
                    mostrarToast("Algumas relações antigas incompatíveis foram descartadas na migração.", "warning");
                }
            }
        }

        const migrado = {
            nome,
            tabela: {
                nome: tabelaDados.nome || nome,
                datas_automaticas: Boolean(tabelaDados.datas_automaticas),
                exclusao_logica: Boolean(tabelaDados.exclusao_logica),
                colunas,
                relacionamentos
            },
            rotas: Array.isArray(item && item.rotas) ? item.rotas : []
        };
        if (item && Object.prototype.hasOwnProperty.call(item, "prefixo") && item.prefixo !== null) {
            migrado.prefixo = item.prefixo;
        }
        if (item && Array.isArray(item.consultas)) {
            migrado.consultas = item.consultas;
        }
        return migrado;
    }

    function renderizarDadosPersonagemNoWorkspace(workspace, personagem, item) {
        const nome = personagem.nome;
        criarPersonagemPadrao(workspace, nome);
        const raiz = obterRaiz(workspace, "character_root");
        const tabelaExistente = raiz.getInputTargetBlock("TABELA");
        const prefixoExistente = raiz.getInputTargetBlock("PREFIXO");

        if (Object.prototype.hasOwnProperty.call(item, "prefixo") && item.prefixo !== null) {
            if (prefixoExistente) {
                prefixoExistente.setFieldValue(String(item.prefixo), "PREFIXO");
                prefixoExistente.render();
            }
        } else if (prefixoExistente) {
            if (prefixoExistente.previousConnection && prefixoExistente.previousConnection.isConnected()) {
                prefixoExistente.previousConnection.disconnect();
            }
            prefixoExistente.dispose(false);
        }

        if (item.tabela && tabelaExistente) {
            tabelaExistente.setFieldValue(item.tabela.nome || nome, "NOME");
            if (tabelaExistente.getField("DATAS_AUTOMATICAS")) {
                tabelaExistente.setFieldValue(item.tabela.datas_automaticas ? "TRUE" : "FALSE", "DATAS_AUTOMATICAS");
            }
            if (tabelaExistente.getField("EXCLUSAO_LOGICA")) {
                tabelaExistente.setFieldValue(item.tabela.exclusao_logica ? "TRUE" : "FALSE", "EXCLUSAO_LOGICA");
            }

            let colunaAntiga = tabelaExistente.getInputTargetBlock("COLUNAS");
            while (colunaAntiga) {
                const proximaColuna = colunaAntiga.getNextBlock();
                if (colunaAntiga.previousConnection && colunaAntiga.previousConnection.isConnected()) {
                    colunaAntiga.previousConnection.disconnect();
                }
                if (colunaAntiga.nextConnection && colunaAntiga.nextConnection.isConnected()) {
                    colunaAntiga.nextConnection.disconnect();
                }
                colunaAntiga.dispose(false);
                colunaAntiga = proximaColuna;
            }

            let anterior = null;
            (item.tabela.colunas || []).forEach((colunaDados) => {
                if (String(colunaDados.nome || "").toLowerCase() === "id") return;
                if (colunaDados.automatica) return;
                const coluna = workspace.newBlock("entity_column");
                if (colunaDados.ehFkAutomatica) {
                    coluna.ehFkAutomatica = true;
                    coluna.setDeletable(false);
                }
                coluna.setFieldValue(colunaDados.nome || "", "NOME");
                const tipoCol = colunaDados.tipo || "texto";
                coluna.setFieldValue(tipoCol, "TIPO");
                if (coluna.getField("OBRIGATORIO")) {
                    coluna.setFieldValue(colunaDados.obrigatorio ? "TRUE" : "FALSE", "OBRIGATORIO");
                }
                if (coluna.getField("UNICO")) {
                    coluna.setFieldValue(colunaDados.unico ? "TRUE" : "FALSE", "UNICO");
                }
                if (colunaDados.valor_padrao !== undefined && colunaDados.valor_padrao !== null) {
                    if (tipoCol === "booleano") {
                        coluna.padraoBooleanoDefinido = true;
                        if (coluna.getField("VALOR_PADRAO_BOOL")) {
                            coluna.setFieldValue(colunaDados.valor_padrao ? "TRUE" : "FALSE", "VALOR_PADRAO_BOOL");
                        }
                    } else if (coluna.getField("VALOR_PADRAO")) {
                        coluna.setFieldValue(String(colunaDados.valor_padrao), "VALOR_PADRAO");
                    }
                }
                if (colunaDados.tamanho_maximo !== undefined && colunaDados.tamanho_maximo !== null && coluna.getField("TAMANHO_MAXIMO")) {
                    coluna.setFieldValue(String(colunaDados.tamanho_maximo), "TAMANHO_MAXIMO");
                }
                if (typeof coluna.atualizarOpcoesVisuais === "function") {
                    coluna.atualizarOpcoesVisuais();
                }
                if (typeof coluna.atualizarIndicadores === "function") {
                    coluna.atualizarIndicadores();
                }
                coluna.initSvg();
                ligarEmPilha(tabelaExistente, "COLUNAS", coluna, anterior);
                anterior = coluna;
            });
            garantirChavePrimaria(workspace);
            garantirColunasAutomaticas(workspace);
            if (anterior) anterior.render();

            if (item.tabela.relacionamentos && typeof item.tabela.relacionamentos === "object") {
                const relObj = item.tabela.relacionamentos;
                if (typeof tabelaExistente.definirRelacionamentos === "function") {
                    tabelaExistente.definirRelacionamentos(
                        Array.isArray(relObj.lista) ? relObj.lista : [],
                        Boolean(relObj.ativo)
                    );
                }
            }
        }

        let ultimaRota = null;
        const consultasAntigas = Array.isArray(item.consultas) ? item.consultas : [];
        (Array.isArray(item.rotas) ? item.rotas : []).forEach((rotaDados, indiceRota) => {
            const rota = workspace.newBlock("api_route");
            rota.setFieldValue(rotaDados.metodo || "GET", "METODO");
            const caminhoPadrao = Object.prototype.hasOwnProperty.call(item, "prefixo") ? "todos" : "/api/v1/recursos";
            rota.setFieldValue(rotaDados.caminho !== undefined ? rotaDados.caminho : caminhoPadrao, "CAMINHO");
            if (Array.isArray(rotaDados.parametros) && typeof rota.definirTiposParametros === "function") {
                rota.definirTiposParametros(rotaDados.parametros);
            }
            rota.initSvg();
            ligarEmPilha(raiz, "ROTAS", rota, ultimaRota);
            ultimaRota = rota;

            if (Object.prototype.hasOwnProperty.call(rotaDados, "entrada")) {
                restaurarEncaixeDTO(workspace, rota, personagem, "ENTRADA", rotaDados.entrada);
            }
            if (Object.prototype.hasOwnProperty.call(rotaDados, "saida")) {
                restaurarEncaixeDTO(workspace, rota, personagem, "SAIDA", rotaDados.saida);
            }

            const funcaoDados = rotaDados.funcao;
            const funcaoNome = funcaoDados && typeof funcaoDados === "object"
                ? funcaoDados.nome
                : funcaoDados;
            const consultaDados = funcaoDados && typeof funcaoDados === "object"
                ? (funcaoDados.consulta || rotaDados.consulta || null)
                : (consultasAntigas[indiceRota] || null);

            const funcao = workspace.newBlock("route_function");
            funcao.setFieldValue(funcaoNome || "listar_recursos", "NOME_FUNCAO");
            funcao.initSvg();
            ligarBlocoNaEntrada(rota, "FUNCAO", funcao);

            if (consultaDados && consultaDados.acao) {
                const consulta = workspace.newBlock("repository_query");
                consulta.setFieldValue(consultaDados.acao, "ACAO");
                consulta.initSvg();
                ligarBlocoNaEntrada(funcao, "CONSULTA", consulta);
                consulta.render();
            }

            const acaoRota = consultaDados && consultaDados.acao ? consultaDados.acao : null;
            const codigoPadrao = acaoRota === "criar" ? 201 : acaoRota === "excluir" ? 204 : 200;
            const codigoSucesso = rotaDados.codigo_sucesso !== undefined
                ? Number(rotaDados.codigo_sucesso)
                : codigoPadrao;
            const aceita404 = acaoRota === "buscar_por_id" || acaoRota === "atualizar" || acaoRota === "excluir";
            const erro404 = rotaDados.erro_nao_encontrado !== undefined
                ? Boolean(rotaDados.erro_nao_encontrado)
                : aceita404;

            rota.ultimaAcaoResposta = acaoRota;
            if (rota.getField("CODIGO_SUCESSO")) {
                rota.setFieldValue(String([200, 201, 204].includes(codigoSucesso) ? codigoSucesso : codigoPadrao), "CODIGO_SUCESSO");
            }
            if (rota.getField("ERRO_404")) {
                rota.setFieldValue(erro404 ? "TRUE" : "FALSE", "ERRO_404");
            }
            if (typeof rota.sincronizarRespostaPorAcao === "function") {
                rota.sincronizarRespostaPorAcao();
            }
            if (Array.isArray(rotaDados.erros) && typeof rota.definirMensagensErros === "function") {
                rota.definirMensagensErros(rotaDados.erros);
            }

            funcao.render();
            rota.render();
        });
        raiz.render();
    }

    function restaurarDoContrato(dados) {
        state.workspaceAplicacao = criarWorkspace("aplicacao", "aplicacao");
        criarAplicacaoPadrao(state.workspaceAplicacao);
        garantirWorkspacePersonagemUnico();

        const raizAplicacao = obterRaiz(state.workspaceAplicacao, "application_root");
        const projeto = dados.projeto || {};
        raizAplicacao.setFieldValue(projeto.nome || "minha-api", "NOME");

        const pacotes = Array.isArray(projeto.dependencias)
            ? projeto.dependencias.filter((pacote) => ["fastapi", "uvicorn", "sqlalchemy", "pydantic", "python-dotenv"].includes(pacote))
            : [];

        if (pacotes.length > 0) {
            const container = state.workspaceAplicacao.newBlock("dependencies_container");
            container.initSvg();
            ligarBlocoNaEntrada(raizAplicacao, "DEPENDENCIAS", container);
            let anterior = null;
            pacotes.forEach((pacote) => {
                const bloco = state.workspaceAplicacao.newBlock("package_item");
                bloco.setFieldValue(pacote, "PACOTE");
                bloco.initSvg();
                ligarEmPilha(container, "PACOTES", bloco, anterior);
                anterior = bloco;
            });
            container.render();
            if (anterior) anterior.render();
        }

        const banco = projeto.banco;
        if (banco && (banco.tipo === "postgres" || banco.tipo === "mysql")) {
            const container = state.workspaceAplicacao.newBlock("database_container");
            container.initSvg();
            ligarBlocoNaEntrada(raizAplicacao, "BANCO", container);
            const tipoBloco = banco.tipo === "postgres" ? "db_postgres" : "db_mysql";
            const blocoBanco = state.workspaceAplicacao.newBlock(tipoBloco);
            blocoBanco.setFieldValue(banco.host || "localhost", "HOST");
            blocoBanco.setFieldValue(String(banco.porta || (banco.tipo === "postgres" ? 5432 : 3306)), "PORTA");
            blocoBanco.setFieldValue(banco.nome || "", "BANCO");
            blocoBanco.setFieldValue(banco.usuario || "", "USUARIO");
            blocoBanco.setFieldValue(banco.senha || "", "SENHA");
            blocoBanco.initSvg();
            ligarBlocoNaEntrada(container, "DATABASE", blocoBanco);
            blocoBanco.render();
            container.render();
        }
        raizAplicacao.render();

        const personagensDados = Array.isArray(dados.personagens) ? dados.personagens : [];
        personagensDados.forEach((item, indice) => {
            const nome = String(item.nome || `personagem_${indice + 1}`).toLowerCase();
            const dadosMigrados = migrarDadosPersonagemContrato(item, nome);
            criarPersonagem(nome, { dados: dadosMigrados });
        });
    }

    function carregarArquivoProjeto(dados) {
        let contrato = null;
        let layout = { aplicacao: {}, personagens: {} };

        if (dados && typeof dados === "object" && Object.prototype.hasOwnProperty.call(dados, "formato_arquivo")) {
            if (dados.formato_arquivo !== FORMATO_ARQUIVO) {
                throw new Error(`Versão de formato_arquivo (${dados.formato_arquivo}) não suportada.`);
            }
            if (!dados.contrato || typeof dados.contrato !== "object" || !dados.contrato.projeto || !Array.isArray(dados.contrato.personagens)) {
                throw new Error("O arquivo não contém o campo contrato esperado.");
            }
            contrato = dados.contrato;
            if (dados.layout && typeof dados.layout === "object") {
                layout = {
                    aplicacao: dados.layout.aplicacao && typeof dados.layout.aplicacao === "object" ? dados.layout.aplicacao : {},
                    personagens: dados.layout.personagens && typeof dados.layout.personagens === "object" ? dados.layout.personagens : {}
                };
            }
        } else if (dados && typeof dados === "object" && dados.projeto && Array.isArray(dados.personagens)) {
            contrato = dados;
            mostrarToast("Projeto em formato antigo convertido para o novo formato.", "warning");
        } else {
            throw new Error("O arquivo não contém o formato de projeto esperado.");
        }

        state.carregando = true;
        limparWorkspaces();
        state.contadorPersonagens = 0;
        state.layout = layout;

        restaurarDoContrato(contrato);
        aplicarLayoutAplicacao(state.workspaceAplicacao, state.layout.aplicacao);
        state.contextoAtivo = "aplicacao";
        state.activeCharacterId = null;

        sincronizarTodosDtos();
        state.carregando = false;
        ativarContexto("aplicacao", null);
        atualizarValidacao();
        salvarNoLocalStorage();
    }

    async function abrirArquivoJSON(arquivo) {
        if (!arquivo) return;
        try {
            const texto = await arquivo.text();
            const dados = JSON.parse(texto);
            carregarArquivoProjeto(dados);
            mostrarToast("Projeto aberto.", "success");
        } catch (erro) {
            console.error("Erro ao abrir arquivo:", erro);
            mostrarToast(`Não foi possível abrir o JSON: ${erro.message}`, "error");
        } finally {
            elementos.openProjectInput.value = "";
        }
    }

    function limparEstadoLocalStorage() {
        try {
            localStorage.removeItem(CHAVE_LOCAL_STORAGE);
            localStorage.removeItem(CHAVE_LOCAL_STORAGE_ANTIGA);
        } catch (erro) {
            console.warn("Não foi possível limpar o localStorage:", erro);
        }
    }

    function restaurarLocalStorage() {
        try {
            const textoAtual = localStorage.getItem(CHAVE_LOCAL_STORAGE);
            const textoAntigo = localStorage.getItem(CHAVE_LOCAL_STORAGE_ANTIGA);

            if (!textoAtual) {
                if (textoAntigo) {
                    limparEstadoLocalStorage();
                    mostrarToast("Projeto salvo em versão anterior, foi reiniciado", "warning");
                }
                return false;
            }

            const dados = JSON.parse(textoAtual);
            if (!dados || typeof dados !== "object" || dados.formato_arquivo !== FORMATO_ARQUIVO || !dados.contrato) {
                limparEstadoLocalStorage();
                mostrarToast("Projeto salvo em versão anterior, foi reiniciado", "warning");
                return false;
            }

            carregarArquivoProjeto(dados);
            return true;
        } catch (erro) {
            // Se o carregamento falhar, descarta o estado corrompido e inicia um workspace limpo.
            try {
                limparWorkspaces();
            } catch (erroLimpeza) {
                console.warn("Não foi possível limpar o workspace parcial:", erroLimpeza);
            }
            limparEstadoLocalStorage();
            state.carregando = false;
            console.error("Não foi possível restaurar o projeto salvo localmente:", erro);
            elementos.storageStatusDot.classList.add("is-error");
            elementos.storageStatusText.textContent = "Falha ao restaurar o projeto local";
            mostrarToast("Projeto salvo em versão anterior, foi reiniciado", "warning");
            return false;
        }
    }

    function reiniciarEditor() {
        state.reiniciando = true;
        window.clearTimeout(state.temporizadorPersistencia);
        window.clearTimeout(state.temporizadorValidacao);
        limparEstadoLocalStorage();
        window.location.reload();
    }

    // ---------------------------------------------------------------------
    // Geração do projeto e download do ZIP
    // ---------------------------------------------------------------------

    function nomeArquivoZip(contrato) {
        const nome = contrato && contrato.projeto ? contrato.projeto.nome : "projeto";
        return normalizarNomeArquivo(nome);
    }

    async function baixarZip() {
        try {
            const projeto = obterMapaDeArquivos();
            const rotulo = elementos.downloadZipButton.querySelector("span");
            elementos.downloadZipButton.disabled = true;
            rotulo.textContent = "Empacotando...";
            const blob = await empacotarZip(projeto.mapa);
            baixarArquivo(blob, `${nomeArquivoZip(projeto.contrato)}.zip`);
            mostrarToast("Projeto gerado e download iniciado.", "success");
        } catch (erro) {
            console.error("Erro ao baixar ZIP:", erro);
            mostrarToast(erro.message || "Não foi possível gerar o ZIP.", "error");
        } finally {
            const rotulo = elementos.downloadZipButton.querySelector("span");
            if (rotulo) rotulo.textContent = "Baixar .zip";
            atualizarValidacao();
        }
    }

    // ---------------------------------------------------------------------
    // Inicialização da tela
    // ---------------------------------------------------------------------

    function inicializarEventos() {
        elementos.addCharacterButton.addEventListener("click", adicionarPersonagem);
        elementos.saveProjectButton.addEventListener("click", salvarArquivoJSON);
        elementos.openProjectButton.addEventListener("click", () => elementos.openProjectInput.click());
        elementos.openProjectInput.addEventListener("change", (evento) => abrirArquivoJSON(evento.target.files[0]));
        elementos.downloadZipButton.addEventListener("click", baixarZip);
        elementos.copyApiButton.addEventListener("click", copiarApiMd);
        if (elementos.toggleJsonButton) {
            elementos.toggleJsonButton.addEventListener("click", togglePainelJson);
        }
        if (elementos.copyJsonButton) {
            elementos.copyJsonButton.addEventListener("click", () => {
                if (state.abaPrevia === "api") copiarApiMd();
                else copiarJsonContrato();
            });
        }
        elementos.jsonTabButton.addEventListener("click", () => selecionarAbaPrevia("json"));
        elementos.apiTabButton.addEventListener("click", () => selecionarAbaPrevia("api"));
        if (elementos.resetEditorButton) {
            elementos.resetEditorButton.addEventListener("click", reiniciarEditor);
        }
        window.addEventListener("resize", () => {
            if (state.workspaceAtivo) Blockly.svgResize(state.workspaceAtivo);
        });
        document.addEventListener("keydown", (evento) => {
            if (evento.key !== "Escape") return;
            const ws = state.workspaceAtivo;
            if (!ws) return;
            if (typeof ws.cancelCurrentGesture === "function") {
                ws.cancelCurrentGesture();
            }
            if (ws.currentGesture_ && typeof ws.currentGesture_.cancel === "function") {
                ws.currentGesture_.cancel();
            }
            if (typeof Blockly.hideChaff === "function") {
                Blockly.hideChaff();
            }
        });
        window.addEventListener("beforeunload", salvarNoLocalStorage);
    }

    function inicializar() {
        if (!window.Blockly || !window.FastAPIBlocksToolboxes || !window.ProjectGenerator) {
            mostrarToast("Não foi possível carregar o Blockly. Verifique sua conexão com a internet.", "error");
            return;
        }

        inicializarEventos();

        const restaurou = restaurarLocalStorage();
        if (!restaurou) {
            state.carregando = true;
            state.workspaceAplicacao = criarWorkspace("aplicacao", "aplicacao");
            criarAplicacaoPadrao(state.workspaceAplicacao);
            garantirWorkspacePersonagemUnico();
            state.carregando = false;
            ativarContexto("aplicacao");
            atualizarValidacao();
            salvarNoLocalStorage();
        }

        renderizarPersonagens();
        atualizarNomeNoCabecalho();
        atualizarValidacao();
    }

    if (document.readyState === "loading") {
        document.addEventListener("DOMContentLoaded", inicializar);
    } else {
        inicializar();
    }
})();
