import { nomeClasse, nomeModulo } from "./convencoes.js";

function mensagemDaRota(rota, codigo, padrao) {
    const erros = Array.isArray(rota.erros) ? rota.erros : [];
    const erro = erros.find((item) => item.codigo === codigo);
    return erro && erro.mensagem ? erro.mensagem : padrao;
}

function rotasValidas(personagens) {
    return personagens.flatMap((personagem) => (Array.isArray(personagem.rotas) ? personagem.rotas : [])
        .filter((rota) => rota && rota.funcao && rota.funcao.nome)
        .map((rota) => ({ personagem, rota })));
}

function mapaMensagens(rotas, codigo, padrao) {
    return Object.fromEntries(rotas
        .filter(({ rota }) => (Array.isArray(rota.erros) ? rota.erros : []).some((erro) => erro.codigo === codigo))
        .map(({ personagem, rota }) => [
            `${nomeModulo(personagem)}.${rota.funcao.nome}`,
            mensagemDaRota(rota, codigo, padrao)
        ]));
}

function gerarHandlerNaoEncontrado(personagem) {
    const classe = nomeClasse(personagem);
    const erro = `${classe}NaoEncontradoError`;
    const nomeHandler = `tratar_${classe.toLowerCase()}_nao_encontrado`;
    return `    async def ${nomeHandler}(request: Request, exc: ${erro}):
        return JSONResponse(
            status_code=404,
            content={"detail": _mensagem_da_rota(request, MENSAGENS_404, "Recurso não encontrado")},
        )

    app.add_exception_handler(${erro}, ${nomeHandler})`;
}

export function gerarErros(contrato) {
    const personagens = Array.isArray(contrato.personagens) ? contrato.personagens : [];
    const rotas = rotasValidas(personagens);
    const mensagens404 = mapaMensagens(rotas, 404, "Recurso não encontrado");
    const mensagens409 = mapaMensagens(rotas, 409, "Conflito de dados");
    const mensagens422 = mapaMensagens(rotas, 422, "Dados inválidos");
    const classes = personagens.map((personagem) => {
        const classe = nomeClasse(personagem);
        return `class ${classe}NaoEncontradoError(ErroAplicacao):
    pass`;
    }).join("\n\n");
    const handlersNaoEncontrado = personagens.map(gerarHandlerNaoEncontrado).join("\n\n");

    return {
        "app/core/erros.py": `import logging

from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.responses import JSONResponse
from sqlalchemy.exc import IntegrityError

logger = logging.getLogger(__name__)

MENSAGENS_404 = ${JSON.stringify(mensagens404, null, 4)}
MENSAGENS_409 = ${JSON.stringify(mensagens409, null, 4)}
MENSAGENS_422 = ${JSON.stringify(mensagens422, null, 4)}


class ErroAplicacao(Exception):
    pass


${classes}


def _mensagem_da_rota(request: Request, mensagens: dict[str, str], padrao: str) -> str:
    rota = request.scope.get("route")
    nome_rota = getattr(rota, "name", None)
    return mensagens.get(nome_rota, padrao)


def registrar_handlers(app: FastAPI) -> None:
${handlersNaoEncontrado}

    @app.exception_handler(IntegrityError)
    async def tratar_integridade(request: Request, exc: IntegrityError):
        return JSONResponse(
            status_code=409,
            content={"detail": _mensagem_da_rota(request, MENSAGENS_409, "Conflito de dados")},
        )

    @app.exception_handler(RequestValidationError)
    async def tratar_validacao(request: Request, exc: RequestValidationError):
        return JSONResponse(
            status_code=422,
            content={"detail": _mensagem_da_rota(request, MENSAGENS_422, "Dados inválidos")},
        )

    @app.exception_handler(Exception)
    async def tratar_erro_interno(request: Request, exc: Exception):
        logger.error("Erro interno não tratado", exc_info=(type(exc), exc, exc.__traceback__))
        return JSONResponse(
            status_code=500,
            content={"detail": "Erro interno do servidor"},
        )
`
    };
}