# Extensões para o Chrome

Pequenas extensões que eu fiz para o meu dia a dia no navegador. Todas usam Manifest V3, não têm bibliotecas externas e não enviam dados para nenhum servidor.

| | Extensão | O que faz |
|---|---|---|
| <img src="BaixarYouTube/extensao/icons/icon48.png" width="40"> | [**Baixar do YouTube**](BaixarYouTube/) | Coloca um botão **⬇ Baixar** nas páginas de vídeo e Shorts do YouTube, e **⬇ Baixar playlist** nas playlists, e salva direto na pasta Downloads (usa o [yt-dlp](https://github.com/yt-dlp/yt-dlp) instalado no PC). |
| <img src="meu-baixador/icons/icon48.png" width="40"> | [**Meu Baixador de Imagens**](meu-baixador/) | Encontra todas as imagens da página, filtra por tamanho, tipo, formato e URL e baixa as que você escolher. |
| <img src="destacar-termos/icon48.png" width="40"> | [**Destacar Termos**](destacar-termos/) | Busca vários termos de uma vez (um por linha), destaca cada um com uma cor e navega entre os resultados. Atalho: `Alt+Shift+F`. |
| <img src="jornada-100/icons/icon48.png" width="40"> | [**Jornada 100%**](jornada-100/) | Mostra no dashboard do ifPonto a que horas você completa a carga diária. Feita para o ifPonto da Temon (`stou.ifractal.com.br/temonservico`). |

## Como instalar

As extensões não estão na Chrome Web Store. Para instalar:

1. Baixe o repositório: botão verde **Code → Download ZIP**, e extraia numa pasta que você não vá apagar.
2. No Chrome, abra `chrome://extensions`.
3. Ligue o **Modo do desenvolvedor** (canto superior direito).
4. Clique em **Carregar sem compactação** e escolha a pasta da extensão:

| Extensão | Pasta para selecionar |
|---|---|
| Baixar do YouTube | `BaixarYouTube/extensao` |
| Meu Baixador de Imagens | `meu-baixador` |
| Destacar Termos | `destacar-termos` |
| Jornada 100% | `jornada-100` |

5. (Opcional) Clique no ícone de quebra-cabeça do Chrome e fixe a extensão na barra.

### Passo extra do Baixar do YouTube (só Windows)

O Chrome não consegue salvar vídeos sozinho, então a extensão chama um programinha no PC. Antes de usar:

1. Abra a pasta `BaixarYouTube/programa` e rode o **`instalar.bat`**. Ele instala o yt-dlp e o ffmpeg pelo `winget`, copia o script de download e registra o link `ytbaixar:` no Windows (só para o seu usuário).
2. Para remover, rode o **`desinstalar.bat`**.

O script só aceita links de vídeo (`/watch?v=` ou `/shorts/`) e de playlist do YouTube.

**Playlists:** os vídeos vão para uma subpasta de Downloads com o nome da playlist, numerados na ordem. Se parar no meio, clique de novo: o que já foi baixado (anotado no `baixados.txt` da subpasta) é pulado.

- Playlists públicas e não listadas são baixadas inteiras.
- Mix, playlists privadas e "Assistir mais tarde" só existem na sua conta, então são baixados os vídeos que já apareceram na página (até uns 150). Role a lista até o fim antes de clicar, ou mude a playlist para "Não listado".
- Há uma pausa entre os vídeos, e o programa para se aparecer o erro 429: é o YouTube bloqueando a conexão por um tempo. Espere algumas horas e clique de novo.

## Atualizar

Baixe de novo, substitua os arquivos da pasta e clique em ↻ (recarregar) no cartão da extensão em `chrome://extensions`. No Baixar do YouTube, rode também o `instalar.bat` de novo.

Cada pasta tem um `LEIA-ME` com mais detalhes de uso e as limitações.
