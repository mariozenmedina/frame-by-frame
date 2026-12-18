# Teste de canvas no Fedora · Frame-by-Frame #27

Bruno, consegue testar o primeiro frame de um vídeo no WebKit do Playwright no teu Fedora?
Em duas máquinas Linux virtualizadas, o controlador ficou pronto, mas o teste só encontrou
pixels transparentes no canto do canvas. Queremos ver se isso também acontece no Fedora nativo.
Uma execução já ajuda, mesmo que falhe na instalação.

## 1. Verifica o ambiente

Usa o terminal do próprio Fedora, fora de Docker, Toolbox e máquinas virtuais, se possível.
Se estiver em outro ambiente, é só indicar qual. Confere as versões com estes comandos.

```bash
git --version
node --version
npx --version
```

Usa Node 22 a partir de 22.18 ou Node 24 a partir de 24.11. Se precisar instalar o Git ou
o Node num Fedora com DNF, a [documentação do Fedora](https://developer.fedoraproject.org/tech/languages/nodejs/nodejs.html)
descreve a instalação por versão. Se o Node 24 estiver disponível no teu Fedora, podes usar
`sudo dnf install git nodejs24` e conferir a versão ativa de novo.

## 2. Baixa o diagnóstico e roda o teste

```bash
git clone --depth 1 --branch diagnostics/27-fedora https://github.com/mariozenmedina/frame-by-frame.git frame-by-frame-fedora
cd frame-by-frame-fedora
bash scripts/fedora-27.sh
```

O script usa pnpm 11.5.3 (via npx se necessário), instala as dependências do projeto e baixa o
WebKit do Playwright 1.62.1. Ele compila a biblioteca e roda só o teste do canvas, sem janela.
O próprio teste inicia o servidor local na porta 4173. Deixa essa porta livre.

Esta branch parte da versão 1.0.0 (`aac7136`) e mantém a biblioteca, os vídeos e o Playwright
da comparação anterior. O diagnóstico extra só entra em ação se a primeira verificação de
pixels falhar. O arquivo `fedora-27-*.log` na pasta do projeto guarda a saída do terminal.

## 3. Me manda o resultado

Pode mandar por mensagem ou comentar na [issue #27](https://github.com/mariozenmedina/frame-by-frame/issues/27).
Copia o começo do log com Fedora, kernel, arquitetura, commit e versões das ferramentas e diz
se foi no Fedora nativo. Depois manda o resultado correspondente.

- **Passou** — basta o resumo `1 passed`.
- **Falhou no teste** — manda o erro e a linha inteira que começa com `Canvas diagnostics`,
  se aparecer. Ela mostra os pixels antes e depois de redesenhar e o resultado de copiar o
  vídeo direto para outro canvas.
- **O WebKit não iniciou** — manda o primeiro erro e a lista de bibliotecas ausentes, se houver.
  Isso já ajuda a separar um problema de instalação de uma falha de desenho.

O Fedora está fora da [lista oficial do Playwright](https://playwright.dev/docs/intro#system-requirements).
Se faltar uma biblioteca, podes parar por aí. Não precisa desativar verificações, enviar ZIP,
alterar o código nem abrir PR. Remove caminhos pessoais antes de compartilhar o log.

Se preferir rodar os 42 casos nos três navegadores de uma vez, usa
`bash scripts/fedora-27.sh --full` no lugar do comando de teste acima. Nesse caso, manda o
resumo completo. Não precisa rodar as duas opções.

Valeu pela ajuda!
