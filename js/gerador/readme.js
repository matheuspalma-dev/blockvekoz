function texto(valor, padrao) {
    const resultado = String(valor || "").trim();
    return resultado || padrao;
}

function nomesPersonagens(personagens) {
    return personagens
        .map((personagem) => texto(personagem && personagem.nome, "personagem"))
        .join(", ");
}

function caminhoFinal(personagem, rota) {
    const prefixo = String((personagem && personagem.prefixo) || "").trim();
    const caminho = String((rota && rota.caminho) || "").trim();

    if (!prefixo) return caminho ? (caminho.startsWith("/") ? caminho : `/${caminho}`) : "/";
    if (!caminho) return prefixo;
    return `${prefixo.replace(/\/$/, "")}/${caminho.replace(/^\//, "")}`;
}

function gerarPreRequisitos(banco) {
    const postgres = banco.tipo !== "mysql";
    const nomeBanco = texto(banco.nome, "app");
    const usuario = texto(banco.usuario, postgres ? "postgres" : "root");
    const senha = "sua_senha";

    if (postgres) {
        return `## Pré-requisitos

- Python 3.10 a 3.13.
- PostgreSQL instalado e em execução, com banco e usuário criados.

Exemplo para criar o banco:

\`\`\`bash
createdb -U ${usuario} ${nomeBanco}
\`\`\`

Alternativa com Docker:

\`\`\`bash
docker run --name ${nomeBanco}-postgres -e POSTGRES_DB=${nomeBanco} -e POSTGRES_USER=${usuario} -e POSTGRES_PASSWORD=${senha} -p 5432:5432 -d postgres
\`\`\``;
    }

    const usuarioDocker = usuario === "root"
        ? ""
        : ` -e MYSQL_USER=${usuario} -e MYSQL_PASSWORD=${senha}`;

    return `## Pré-requisitos

- Python 3.10 a 3.13.
- MySQL ou MariaDB instalado e em execução, com banco e usuário criados.

Exemplo para criar o banco:

\`\`\`bash
mysql -u ${usuario} -p -e "CREATE DATABASE ${nomeBanco};"
\`\`\`

Alternativa com Docker:

\`\`\`bash
docker run --name ${nomeBanco}-mysql -e MYSQL_DATABASE=${nomeBanco}${usuarioDocker} -e MYSQL_ROOT_PASSWORD=${senha} -p 3306:3306 -d mysql
\`\`\``;
}

function gerarDependencias(dependencias) {
    if (dependencias.length === 0) return "";

    return `\n\n### Dependências escolhidas

${dependencias.map((dependencia) => `- \`${dependencia}\``).join("\n")}`;
}

function gerarEndpoints(personagens) {
    const endpoints = personagens.flatMap((personagem) => (Array.isArray(personagem.rotas) ? personagem.rotas : [])
        .filter((rota) => rota && rota.funcao && rota.funcao.nome && rota.funcao.consulta)
        .map((rota) => `- ${texto(rota.metodo, "GET").toUpperCase()} \`${caminhoFinal(personagem, rota)}\``));

    return endpoints.length > 0 ? endpoints.join("\n") : "- Nenhuma rota foi definida.";
}

export function gerarReadme(contrato) {
    const projeto = contrato && contrato.projeto ? contrato.projeto : {};
    const banco = projeto.banco || {};
    const personagens = Array.isArray(contrato && contrato.personagens) ? contrato.personagens : [];
    const dependencias = [...new Set((Array.isArray(projeto.dependencias) ? projeto.dependencias : [])
        .map((dependencia) => String(dependencia || "").trim())
        .filter(Boolean))];
    const nomeProjeto = texto(projeto.nome, "api");
    const descricaoPersonagens = nomesPersonagens(personagens);

    return `# ${nomeProjeto}

API para gerenciar: ${descricaoPersonagens}.

${gerarPreRequisitos(banco)}

## Configuração

Copie o arquivo de exemplo:

\`\`\`bash
cp .env.example .env
\`\`\`

Preencha o arquivo \`.env\` com os dados do seu banco:

- \`DB_TYPE\`: tipo do banco, \`${banco.tipo === "mysql" ? "mysql" : "postgres"}\`.
- \`DB_HOST\`: endereço do servidor do banco.
- \`DB_PORT\`: porta do servidor do banco.
- \`DB_NAME\`: nome do banco de dados.
- \`DB_USER\`: usuário do banco de dados.
- \`DB_PASSWORD\`: senha do usuário do banco de dados.

O arquivo \`.env.example\` usa apenas um valor de exemplo para a senha. Não coloque a senha real nele.

## Instalação

Crie e ative o ambiente virtual.

Linux/macOS:

\`\`\`bash
python -m venv .venv
source .venv/bin/activate
\`\`\`

Windows:

\`\`\`powershell
python -m venv .venv
.venv\\Scripts\\Activate.ps1
\`\`\`

Instale as dependências:

\`\`\`bash
pip install -r requirements.txt
\`\`\`${gerarDependencias(dependencias)}

## Criar as tabelas

A aplicação não cria as tabelas sozinha. Com o \`.env\` preenchido, execute uma vez:

\`\`\`bash
python -c "import app.main; from app.core.database import Base, engine; Base.metadata.create_all(engine)"
\`\`\`

O comando cria somente as tabelas que ainda não existem; ele não altera tabelas já criadas.

## Executar

\`\`\`bash
uvicorn app.main:app --reload
\`\`\`

A API estará em \`http://127.0.0.1:8000\`. A documentação automática estará em \`http://127.0.0.1:8000/docs\`.

## Estrutura de pastas

\`\`\`text
.
├── README.md
├── API.md
├── requirements.txt
├── .env.example
└── app/
    ├── __init__.py
    ├── main.py
    ├── core/
    │   ├── __init__.py
    │   ├── config.py
    │   ├── database.py
    │   └── erros.py
    └── <modulo>/
        ├── <modulo>_model.py
        ├── <modulo>_schema.py
        ├── <modulo>_repository.py
        ├── <modulo>_service.py
        └── <modulo>_controller.py
\`\`\`

- \`app/\`: código da aplicação FastAPI.
- \`app/core/\`: configuração, conexão com o banco e tratamento de erros.
- \`app/<modulo>/\`: código de cada personagem, separado por camada. Relações muitos-para-muitos acrescentam um arquivo \`_association.py\`.

## Endpoints

${gerarEndpoints(personagens)}

Os detalhes de cada endpoint ficam no \`API.md\`.
`;
}