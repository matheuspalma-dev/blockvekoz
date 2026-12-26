function valorExemplo(valor, padrao) {
    const texto = String(valor || "").trim();
    return texto || padrao;
}

function gerarConfig() {
    return `from os import getenv

from dotenv import load_dotenv

load_dotenv()

DB_TYPE = getenv("DB_TYPE", "postgres")
DB_HOST = getenv("DB_HOST", "localhost")
DB_PORT = getenv("DB_PORT", "5432")
DB_NAME = getenv("DB_NAME", "app")
DB_USER = getenv("DB_USER", "postgres")
DB_PASSWORD = getenv("DB_PASSWORD", "")
`;
}

function gerarDatabase() {
    return `from urllib.parse import quote

from sqlalchemy import create_engine
from sqlalchemy.orm import DeclarativeBase, sessionmaker

from app.core.config import DB_HOST, DB_NAME, DB_PASSWORD, DB_PORT, DB_TYPE, DB_USER


class Base(DeclarativeBase):
    pass


def montar_url_banco() -> str:
    if DB_TYPE == "postgres":
        driver = "postgresql+psycopg"
    elif DB_TYPE == "mysql":
        driver = "mysql+pymysql"
    else:
        raise ValueError(f"Tipo de banco não suportado: {DB_TYPE}")

    usuario = quote(DB_USER, safe="")
    senha = quote(DB_PASSWORD, safe="")
    return f"{driver}://{usuario}:{senha}@{DB_HOST}:{DB_PORT}/{DB_NAME}"


engine = create_engine(montar_url_banco())
SessionLocal = sessionmaker(autocommit=False, autoflush=False, bind=engine)


def get_db():
    db = SessionLocal()
    try:
        yield db
    finally:
        db.close()
`;
}

function gerarEnvExample(banco) {
    const tipo = banco.tipo === "mysql" ? "mysql" : "postgres";
    const portaPadrao = tipo === "mysql" ? "3306" : "5432";
    return `DB_TYPE=${tipo}
DB_HOST=${valorExemplo(banco.host, "localhost")}
DB_PORT=${valorExemplo(banco.porta, portaPadrao)}
DB_NAME=${valorExemplo(banco.nome, "app")}
DB_USER=${valorExemplo(banco.usuario, tipo === "mysql" ? "root" : "postgres")}
DB_PASSWORD=sua_senha_aqui
`;
}

export function gerarArquivosBanco(contrato) {
    const banco = contrato.projeto.banco;
    return {
        "app/core/config.py": gerarConfig(),
        "app/core/database.py": gerarDatabase(),
        ".env.example": gerarEnvExample(banco)
    };
}