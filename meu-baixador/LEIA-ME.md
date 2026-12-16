# Meu Baixador de Imagens

Extensão do Chrome que encontra todas as imagens da página aberta e baixa as que você escolher.

## Como instalar

1. Descompacte o .zip em uma pasta que você não vá apagar.
2. No Chrome, abra `chrome://extensions`.
3. Ligue o **Modo do desenvolvedor** (canto superior direito).
4. Clique em **Carregar sem compactação** e escolha a pasta `meu-baixador`.
5. Fixe o ícone na barra (ícone de quebra-cabeça → alfinete).

Depois de mudar algum arquivo, clique em ↻ no cartão da extensão em `chrome://extensions` para recarregar.

## O que ela faz

- Procura imagens em `<img>`, `srcset`, `<picture>`, lazy-load (`data-src`), fundos de CSS (incluindo `::before`/`::after`), SVGs desenhados no HTML, favicons, `og:image`, pôsteres de vídeo, links para imagens e iframes.
- Mostra em cada cartão o tipo (JPG, PNG, SVG…), as dimensões e o peso do arquivo.
- Filtros: **Tamanho** (largura e altura mínimas e máximas), **Tipo**, **Formato** (quadrado, horizontal, vertical) e **URL** (texto ou expressão regular).
- Ordenação por ordem na página, dimensões, peso, tipo ou URL.
- Clique para selecionar e Shift+clique para selecionar um intervalo. Tem também o botão Selecionar tudo / Desmarcar tudo.
- Ao passar o mouse no cartão: abrir em nova aba, copiar URL, baixar só aquela imagem.
- Copia as URLs das imagens selecionadas (ou de todas as visíveis, se nenhuma estiver selecionada).
- Configurações: pasta dentro de Downloads, perguntar onde salvar, número de colunas, mostrar/esconder URL, esconder imagens quebradas.
- Os filtros e as configurações ficam salvos para a próxima vez.

## Arquivos

- `manifest.json`: definição da extensão (Manifest V3)
- `popup.html` / `popup.css`: interface
- `popup.js`: toda a lógica (coleta, filtros, download)
- `icons/`: ícones
