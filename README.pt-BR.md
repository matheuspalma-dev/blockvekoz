# blockvekoz

Um editor visual de blocos que gera um projeto FastAPI completo em Python.

**Demonstração online:** https://blockvekoz.vercel.app

Monte sua API encaixando blocos. Defina as tabelas do banco, as rotas, os dados de entrada e saída, as mensagens de erro e os relacionamentos entre as tabelas. Depois baixe um `.zip` com um projeto pronto para rodar: pastas organizadas, dependências, configuração, README e documentação da API.

## Funcionalidades

- Editor visual com blocos para o projeto, o banco de dados e cada recurso (chamado de "personagem").
- Tabelas com colunas tipadas, marcações de obrigatório e único, valores padrão, tamanho máximo, datas automáticas e exclusão lógica.
- Relacionamentos entre tabelas: um para um, um para muitos e muitos para muitos.
- Rotas com ações de CRUD automáticas: buscar todos, buscar por id, registrar, atualizar e deletar.
- Dados de entrada e saída (DTOs), com códigos HTTP e mensagens de erro.
- Projeto gerado organizado por recurso, em camadas: controller, service e repository.
- `README.md` e `API.md` gerados, explicando como rodar o projeto e todos os endpoints.
- Funciona inteiramente no navegador. Não precisa de servidor, e nada do que você monta é enviado a lugar nenhum.

## Como funciona

1. Monte a API no editor, usando os blocos.
2. Confira as mensagens de validação exibidas na tela.
3. Clique em **Baixar .zip** para obter o projeto.
4. Descompacte, configure o banco e rode o projeto.

O editor também salva e abre o projeto como arquivo `.json`, para você continuar depois ou compartilhar.

## Rodando um projeto gerado

O `README.md` dentro do projeto gerado explica os passos exatos para o seu banco e as suas dependências. Em resumo:

    cd seu-projeto
    python -m venv .venv
    source .venv/bin/activate          # Windows: .venv\Scripts\activate
    pip install -r requirements.txt
    cp .env.example .env               # depois preencha os dados do banco
    uvicorn app.main:app --reload

Depois abra http://127.0.0.1:8000/docs.

## Rodando o editor localmente

O editor é um site estático, sem etapa de build. Sirva a pasta com qualquer servidor estático, por exemplo:

    python -m http.server

e abra http://localhost:8000 no navegador.

## Como contribuir

Contribuições são bem-vindas. Leia [CONTRIBUTING.pt-BR.md](CONTRIBUTING.pt-BR.md) antes de abrir um pull request.

## Segurança

Para reportar uma vulnerabilidade, siga as instruções em [SECURITY.md](SECURITY.md). Não abra issue pública para problemas de segurança.

## Código de conduta

Este projeto segue o [Código de Conduta](CODE_OF_CONDUCT.md).

## Licença

Este projeto é licenciado sob a GNU Affero General Public License v3.0. Veja [LICENSE](LICENSE).

O código gerado pelo editor pertence a quem o gerou. A licença se aplica ao editor em si.

Copyright (C) 2026 Matheus Palma Bubola