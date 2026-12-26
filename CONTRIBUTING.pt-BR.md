# Como contribuir com o blockvekoz

Obrigado por querer ajudar. Você pode contribuir reportando bugs, sugerindo funcionalidades, melhorando a documentação ou enviando código.

Idiomas: issues e pull requests podem ser escritos em português ou inglês.

## Antes de começar

- Para correções pequenas (erros de digitação, um botão quebrado, um bug claro), abra um pull request direto.
- Para mudanças maiores (novos blocos, mudanças no formato JSON, novos arquivos gerados), abra uma issue antes para discutir o desenho. Assim evitamos trabalho perdido.
- Procure nas issues existentes antes de abrir uma nova.

## Preparando o ambiente

O editor é um site estático: HTML, CSS e JavaScript puros, com o Google Blockly carregado por CDN. Não há etapa de build.

1. Faça um fork do repositório e clone o seu fork.
2. Sirva a pasta com qualquer servidor estático (por exemplo, `python -m http.server`) e abra no navegador.

## Diretrizes

- Use HTML, CSS e JavaScript puros. Não adicione frameworks ou ferramentas de build sem antes discutir.
- Mantenha as mudanças focadas. Cada pull request deve resolver um problema.
- Qualquer mudança no formato JSON, nos blocos ou nas regras de validação deve atualizar a documentação interna do projeto no mesmo passo.
- Não envie segredos, arquivos `.env` nem credenciais reais de banco.

## Commits e Developer Certificate of Origin

Todo commit precisa ser assinado, para confirmar que você tem direito de enviá-lo. Use a opção `-s`:

    git commit -s -m "Descrição curta da mudança"

Isso adiciona uma linha `Signed-off-by` com seu nome e e-mail, conforme o Developer Certificate of Origin (https://developercertificate.org).

## Processo de pull request

1. Crie uma branch a partir de `main` com um nome descritivo (por exemplo, `fix/lista-dependencias`).
2. Descreva o que mudou e por quê, e vincule a issue relacionada, se houver.
3. Mantenha o pull request pequeno o bastante para revisar de uma vez.
4. Seja paciente e respeitoso durante a revisão. Pedidos de mudança são normais.

## Licença das contribuições

Ao enviar uma contribuição, você concorda que ela será licenciada sob a GNU Affero General Public License v3.0, a mesma licença do projeto.

## Código de conduta

Este projeto segue o Código de Conduta em CODE_OF_CONDUCT.md. Ao participar, você concorda em segui-lo.

## Problemas de segurança

Não abra issue pública para problemas de segurança. Veja SECURITY.md.