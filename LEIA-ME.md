# Relatórios de Obra · D.S Engenharia e Construções

App simples e gratuito para fazer relatórios fotográficos de obra no celular.
Funciona sem internet, sem login e sem servidor pago. Os dados ficam guardados no próprio celular.

## Arquivos
- `index.html`: a página do app
- `css/estilo.css`: cores e visual (copiados do app financeiro)
- `js/app.js`: telas, fotos e salvamento automático
- `js/db.js`: banco de dados do celular (IndexedDB)
- `js/pdf.js`: geração do PDF
- `vendor/jspdf.umd.min.js`: biblioteca gratuita que gera o PDF
- `sw.js` e `manifest.webmanifest`: deixam o app instalável e funcionando offline
- `fontes/` e `icones/`: fonte Inter e ícones do app

## Publicar no GitHub Pages (grátis)
1. Entre em github.com e clique em **New repository**. Nome: `relatorios-obra`. Marque **Public** e clique em **Create repository**.
2. Na página do repositório, clique em **uploading an existing file**.
3. Arraste para lá **todo o conteúdo** da pasta `relatorios-obra` (os arquivos e as pastas css, js, fontes, icones e vendor). Clique em **Commit changes**.
4. Vá em **Settings → Pages**. Em *Branch*, escolha **main** e **/(root)**, depois clique em **Save**.
5. Espere 1 ou 2 minutos. O endereço aparece no topo da página, assim: `https://SEU-USUARIO.github.io/relatorios-obra/`

## Instalar o ícone no celular
**Android (Chrome):** abra o endereço, toque nos 3 pontinhos ⋮ e depois em **Instalar app** (ou **Adicionar à tela inicial**).
**iPhone (Safari):** abra o endereço, toque em **Compartilhar** (quadrado com seta) e depois em **Adicionar à Tela de Início**.

Abra o app uma vez com internet. Depois disso ele funciona offline na obra.

## Atualizar o app depois
Envie os arquivos alterados para o mesmo repositório e aumente o número em `sw.js` (`relatorios-v1` vira `relatorios-v2`).
No celular, feche e abra o app duas vezes para ele pegar a versão nova. Os relatórios não são apagados.

## Importante
- Os relatórios ficam **só no celular**. Se desinstalar o app ou limpar os dados do navegador, eles somem.
  Use **Salvar backup** na tela inicial de vez em quando.
- Para restaurar em outro celular, use **Restaurar backup** e escolha o arquivo `.json`.
