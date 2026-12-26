import { nomeClasse, nomeModulo, TIPOS_COLUNA, ACOES_CONSULTA } from "./convencoes.js";
import { gerarRequirements } from "./requirements.js";
import { gerarArquivosBanco } from "./banco.js";
import { gerarModelos } from "./modelos.js";
import { gerarSchemas } from "./schemas.js";
import { gerarRepositorios } from "./repositorios.js";
import { gerarServicos } from "./servicos.js";
import { gerarErros } from "./erros.js";
import { gerarControllers } from "./controllers.js";
import { gerarMain } from "./main.js";
import { gerarReadme } from "./readme.js";
import { gerarApiMd } from "./api_md.js";

export { nomeClasse, nomeModulo, TIPOS_COLUNA, ACOES_CONSULTA };

function validarContratoMinimo(contrato) {
    const problemas = [];

    if (!contrato || typeof contrato !== "object") {
        problemas.push("o contrato deve ser um objeto JSON");
        return problemas;
    }
    if (!contrato.projeto || typeof contrato.projeto !== "object") {
        problemas.push("projeto ausente");
    }
    if (!contrato.projeto || !contrato.projeto.banco || typeof contrato.projeto.banco !== "object") {
        problemas.push("banco ausente em projeto.banco");
    }
    if (!Array.isArray(contrato.personagens) || contrato.personagens.length === 0) {
        problemas.push("é necessário informar ao menos um personagem");
    }
    return problemas;
}

// Nome de função fora do padrão é só aviso no editor, mas precisa virar
// um identificador Python válido no código gerado.
function identificadorPython(nome) {
    if (/^[a-zA-Z_][a-zA-Z0-9_]*$/.test(nome)) return nome;
    const normalizado = nomeModulo(nome);
    return /^[a-z_]/.test(normalizado) ? normalizado : `rota_${normalizado}`;
}

function normalizarContrato(contrato) {
    return {
        ...contrato,
        personagens: contrato.personagens.map((personagem) => ({
            ...personagem,
            rotas: (Array.isArray(personagem.rotas) ? personagem.rotas : []).map((rota) => (
                rota && rota.funcao && rota.funcao.nome
                    ? { ...rota, funcao: { ...rota.funcao, nome: identificadorPython(rota.funcao.nome) } }
                    : rota
            ))
        }))
    };
}

export function gerarProjeto(contrato) {
    const problemas = validarContratoMinimo(contrato);
    if (problemas.length > 0) {
        const erro = new Error(`Contrato inválido:\n${problemas.map((problema) => `- ${problema}`).join("\n")}`);
        erro.problemas = problemas;
        throw erro;
    }

    const normalizado = normalizarContrato(contrato);

    return {
        "README.md": gerarReadme(normalizado),
        "API.md": gerarApiMd(normalizado),
        "requirements.txt": gerarRequirements(normalizado),
        "app/__init__.py": "",
        "app/core/__init__.py": "",
        ...gerarArquivosBanco(normalizado),
        ...gerarModelos(normalizado),
        ...gerarSchemas(normalizado),
        ...gerarRepositorios(normalizado),
        ...gerarServicos(normalizado),
        ...gerarErros(normalizado),
        ...gerarControllers(normalizado),
        ...gerarMain(normalizado)
    };
}