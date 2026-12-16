// Botão flutuante "⬇ Baixar" nas páginas de vídeo e Shorts do YouTube.
// Ao clicar, chama o programa "Baixar YouTube" do PC (link ytbaixar:), que usa o yt-dlp
// e salva o vídeo direto na pasta Downloads.
(function () {
  const ID = "baixar-yt-botao";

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

  function baixar() {
    const url = urlDoVideo();
    if (!url) return;
    const link = document.createElement("a");
    link.href = "ytbaixar:" + encodeURIComponent(url);
    link.style.display = "none";
    document.body.appendChild(link);
    link.click();
    link.remove();

    const botao = document.getElementById(ID);
    if (botao) {
      botao.textContent = "✔ Baixando...";
      setTimeout(() => (botao.textContent = "⬇ Baixar"), 4000);
    }
  }

  function atualizar() {
    const url = urlDoVideo();
    let botao = document.getElementById(ID);
    if (!url) {
      if (botao) botao.remove();
      return;
    }
    if (!botao) {
      botao = document.createElement("button");
      botao.id = ID;
      botao.type = "button";
      botao.textContent = "⬇ Baixar";
      botao.title = "Baixar este vídeo para a pasta Downloads";
      botao.addEventListener("click", baixar);
      document.body.appendChild(botao);
    }
  }

  window.addEventListener("yt-navigate-finish", atualizar);
  window.addEventListener("popstate", atualizar);
  setInterval(atualizar, 1500); // garantia caso o evento do YouTube não dispare
  atualizar();
})();
