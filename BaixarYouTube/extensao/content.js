// Botões flutuantes do YouTube:
//   "⬇ Baixar"          nas páginas de vídeo e Shorts
//   "⬇ Baixar playlist" nas páginas de playlist e nos vídeos abertos dentro de uma playlist
// Ao clicar, chama o programa "Baixar YouTube" do PC (link ytbaixar:), que usa o yt-dlp
// e salva direto na pasta Downloads.
(function () {
  const ID_CAIXA = "baixar-yt-caixa";
  const LIMITE_LINK = 2000; // o Chrome no Windows ignora links externos com mais de 2048 caracteres

  function urlDoVideo() {
    const u = new URL(location.href);
    const v = u.searchParams.get("v");
    if (u.pathname === "/watch" && /^[\w-]{11}$/.test(v || "")) {
      return "https://www.youtube.com/watch?v=" + v;
    }
    const shorts = u.pathname.match(/^\/shorts\/([\w-]{11})/);
    if (shorts) return "https://www.youtube.com/shorts/" + shorts[1];
    return null;
  }

  function idDaPlaylist() {
    const u = new URL(location.href);
    if (u.pathname !== "/watch" && u.pathname !== "/playlist") return null;
    const lista = u.searchParams.get("list") || "";
    return /^[\w-]{2,64}$/.test(lista) ? lista : null;
  }

  // Vídeos da playlist que já estão carregados na página, na ordem da playlist.
  // Procura pelos links (e não por classes do YouTube) para resistir a mudanças de layout.
  function videosNaPagina(lista) {
    const posicoes = new Map();
    for (const a of document.querySelectorAll('a[href*="/watch?"]')) {
      const p = new URL(a.href).searchParams;
      const v = p.get("v") || "";
      if (p.get("list") !== lista || !/^[\w-]{11}$/.test(v)) continue;
      const posicao = Number(p.get("index")) || Infinity;
      posicoes.set(v, Math.min(posicao, posicoes.get(v) ?? Infinity));
    }
    return [...posicoes]
      .sort((a, b) => (a[1] === b[1] ? 0 : a[1] - b[1]))
      .map(([v]) => v);
  }

  function nomeDaPlaylist() {
    if (location.pathname === "/playlist") {
      return document.title.replace(/^\(\d+\+?\)\s*/, "").replace(/ - YouTube$/, "");
    }
    const titulo = document.querySelector(
      "ytd-playlist-panel-renderer:not([hidden]) #header-description h3"
    );
    return titulo ? titulo.textContent.trim().replace(/\s+/g, " ") : "";
  }

  // O programa lista a playlist pelo id. "nome" e "ids" são a reserva para as que só
  // existem na sua conta (Mix, privadas, Assistir mais tarde).
  function linkDaPlaylist(lista) {
    const nome = [...nomeDaPlaylist()].slice(0, 60).join("").toWellFormed();
    let link = "ytbaixar:playlist?list=" + lista + "&nome=" + encodeURIComponent(nome) + "&ids=";
    link += videosNaPagina(lista)
      .slice(0, Math.floor((LIMITE_LINK - link.length) / 12))
      .join(".");
    return link;
  }

  function abrirPrograma(href, botao) {
    const link = document.createElement("a");
    link.href = href;
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();

    const texto = botao.dataset.texto;
    botao.textContent = "✔ Baixando...";
    setTimeout(() => (botao.textContent = texto), 4000);
  }

  function baixarVideo(evento) {
    const url = urlDoVideo();
    if (url) abrirPrograma("ytbaixar:" + encodeURIComponent(url), evento.currentTarget);
  }

  function baixarPlaylist(evento) {
    const lista = idDaPlaylist();
    if (lista) abrirPrograma(linkDaPlaylist(lista), evento.currentTarget);
  }

  function mostrarBotao(id, visivel, texto, dica, aoClicar) {
    let botao = document.getElementById(id);
    if (!visivel) {
      if (botao) botao.remove();
      return;
    }
    if (botao) return;

    let caixa = document.getElementById(ID_CAIXA);
    if (!caixa) {
      caixa = document.createElement("div");
      caixa.id = ID_CAIXA;
      document.body.appendChild(caixa);
    }
    botao = document.createElement("button");
    botao.id = id;
    botao.type = "button";
    botao.textContent = botao.dataset.texto = texto;
    botao.title = dica;
    botao.addEventListener("click", aoClicar);
    caixa.appendChild(botao);
  }

  function atualizar() {
    mostrarBotao(
      "baixar-yt-botao", !!urlDoVideo(),
      "⬇ Baixar", "Baixar este vídeo para a pasta Downloads", baixarVideo
    );
    mostrarBotao(
      "baixar-yt-playlist", !!idDaPlaylist(),
      "⬇ Baixar playlist", "Baixar todos os vídeos desta playlist para a pasta Downloads", baixarPlaylist
    );
  }

  window.addEventListener("yt-navigate-finish", atualizar);
  window.addEventListener("popstate", atualizar);
  setInterval(atualizar, 1500); // garantia caso o evento do YouTube não dispare
  atualizar();
})();
