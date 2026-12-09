// Editor de anotações nas fotos: setas, círculos, retângulos, linhas, caneta livre e texto.
// A foto original é guardada separada, então dá para editar, desfazer ou remover as anotações depois.
(() => {
  const CORES = [["#e53935", "Vermelho"], ["#fdd835", "Amarelo"], ["#ffffff", "Branco"], ["#1e88e5", "Azul"], ["#111111", "Preto"]];
  const ESP = { fina: 0.004, media: 0.007, grossa: 0.012 };
  const FERR = [
    ["seta", "Seta", '<path d="M5 19L19 5M10 5h9v9"/>'],
    ["circ", "Círculo", '<ellipse cx="12" cy="12" rx="9" ry="7"/>'],
    ["ret", "Retângulo", '<rect x="3.5" y="6" width="17" height="12" rx="1"/>'],
    ["linha", "Linha", '<path d="M4 20L20 4"/>'],
    ["livre", "Caneta", '<path d="M4 20c3-1 4-6 7-6s2 4 5 4 3-5 4-7"/>'],
    ["texto", "Texto", '<path d="M5 6V4h14v2M12 4v16M9 20h6"/>'],
  ];
  const svg = (d, s = 24) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

  // ---------- desenho ----------
  function desenhar(g, s, S) {
    const lw = Math.max(2, s.esp * S);
    g.save();
    g.strokeStyle = g.fillStyle = s.cor; g.lineWidth = lw; g.lineCap = "round"; g.lineJoin = "round";
    g.shadowColor = s.cor === "#111111" ? "rgba(255,255,255,.6)" : "rgba(0,0,0,.55)"; g.shadowBlur = lw * 1.2;
    if (s.t === "seta" || s.t === "linha") {
      const { x1, y1, x2, y2 } = s, a = Math.atan2(y2 - y1, x2 - x1);
      if (s.t === "seta") {
        const h = Math.max(lw * 4.5, S * 0.028), b = 0.5;
        const bx = x2 - Math.cos(a) * h * 0.8, by = y2 - Math.sin(a) * h * 0.8;
        g.beginPath(); g.moveTo(x1, y1); g.lineTo(bx, by); g.stroke();
        g.beginPath(); g.moveTo(x2, y2);
        g.lineTo(x2 - h * Math.cos(a - b), y2 - h * Math.sin(a - b));
        g.lineTo(x2 - h * Math.cos(a + b), y2 - h * Math.sin(a + b));
        g.closePath(); g.fill();
      } else { g.beginPath(); g.moveTo(x1, y1); g.lineTo(x2, y2); g.stroke(); }
    } else if (s.t === "circ") {
      g.beginPath();
      g.ellipse((s.x1 + s.x2) / 2, (s.y1 + s.y2) / 2, Math.abs(s.x2 - s.x1) / 2, Math.abs(s.y2 - s.y1) / 2, 0, 0, Math.PI * 2);
      g.stroke();
    } else if (s.t === "ret") {
      g.strokeRect(Math.min(s.x1, s.x2), Math.min(s.y1, s.y2), Math.abs(s.x2 - s.x1), Math.abs(s.y2 - s.y1));
    } else if (s.t === "livre") {
      g.beginPath(); s.pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke();
    } else if (s.t === "texto") {
      const tam = S * 0.034 * (s.esp / ESP.media) ** 0.6;
      g.font = `700 ${tam}px Inter, system-ui, sans-serif`; g.textBaseline = "middle"; g.shadowBlur = 0;
      g.lineWidth = tam * 0.18; g.strokeStyle = (s.cor === "#111111" || s.cor === "#1e88e5") ? "#fff" : "#111";
      g.strokeText(s.txt, s.x1, s.y1); g.fillText(s.txt, s.x1, s.y1);
    }
    g.restore();
  }

  async function bitmap(blob) {
    try { return await createImageBitmap(blob); }
    catch (e) { return await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = URL.createObjectURL(blob); }); }
  }

  // Junta a foto original com as anotações numa imagem só (é a que aparece no app e no PDF)
  window.renderAnotada = async (base, anot) => {
    const img = await bitmap(base), c = document.createElement("canvas");
    c.width = img.width; c.height = img.height;
    const g = c.getContext("2d"), S = Math.max(c.width, c.height);
    g.drawImage(img, 0, 0); anot.forEach(s => desenhar(g, s, S));
    const blob = await new Promise(ok => c.toBlob(ok, "image/jpeg", 0.85));
    return { blob, w: c.width, h: c.height };
  };
  // Ao girar a foto 90° para a direita, as anotações giram junto. H = altura antes de girar.
  window.girarAnotacoes = (anot, H) => anot.map(s => {
    const r = (x, y) => [H - y, x], n = { ...s };
    if (s.pts) n.pts = s.pts.map(([x, y]) => r(x, y));
    if (s.x1 != null) [n.x1, n.y1] = r(s.x1, s.y1);
    if (s.x2 != null) [n.x2, n.y2] = r(s.x2, s.y2);
    return n;
  });

  // ---------- editor em tela cheia ----------
  window.abrirAnotacao = async (foto, titulo, aoSalvar) => {
    const base = foto.original || foto.blob, img = await bitmap(base);
    let formas = (foto.anot || []).map(s => ({ ...s, pts: s.pts && s.pts.map(p => [...p]) }));
    const desfazer = [];
    let ferr = localStorage.getItem("anot.ferr") || "seta", cor = localStorage.getItem("anot.cor") || "#e53935", esp = localStorage.getItem("anot.esp") || "media";
    let rascunho = null, aberto = true, mudou = false;

    const el = document.createElement("div");
    el.className = "anot";
    el.innerHTML = `
      <div class="anot-top">
        <button class="anot-b" data-a="cancelar">Cancelar</button>
        <b>${titulo}</b>
        <button class="anot-b p" data-a="salvar">Salvar</button>
      </div>
      <div class="anot-area"><canvas></canvas></div>
      <div class="anot-texto" hidden>
        <input type="text" placeholder="Digite ou dite o texto" autocapitalize="sentences" enterkeyhint="done">
        <div class="anot-linha"><button class="anot-b" data-a="txtnao">Cancelar</button><button class="anot-b p" data-a="txtok">Colocar texto</button></div>
      </div>
      <div class="anot-ferr">
        <div class="anot-linha ferrs">${FERR.map(([k, n, d]) => `<button data-f="${k}" aria-label="${n}">${svg(d)}<small>${n}</small></button>`).join("")}</div>
        <div class="anot-linha">
          ${CORES.map(([c, n]) => `<button class="cor" data-c="${c}" style="--c:${c}" aria-label="${n}"></button>`).join("")}
          <button class="esp" data-a="esp" aria-label="Espessura"></button>
          <button class="ico" data-a="desfazer" aria-label="Desfazer">${svg('<path d="M9 14L4 9l5-5"/><path d="M4 9h10a6 6 0 0 1 0 12h-3"/>')}<small>Desfazer</small></button>
          <button class="ico" data-a="limpar" aria-label="Limpar tudo">${svg('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>')}<small>Limpar</small></button>
        </div>
      </div>`;
    document.body.appendChild(el);
    document.body.style.overflow = "hidden";
    history.pushState({ anot: 1 }, "");

    const cv = el.querySelector("canvas"), g = cv.getContext("2d");
    cv.width = img.width; cv.height = img.height;
    const S = Math.max(cv.width, cv.height);

    function redesenhar() {
      g.clearRect(0, 0, cv.width, cv.height); g.drawImage(img, 0, 0);
      formas.forEach(s => desenhar(g, s, S)); if (rascunho) desenhar(g, rascunho, S);
    }
    function atualizarBarra() {
      el.querySelectorAll("[data-f]").forEach(b => b.classList.toggle("on", b.dataset.f === ferr));
      el.querySelectorAll("[data-c]").forEach(b => b.classList.toggle("on", b.dataset.c === cor));
      const e = el.querySelector(".esp"); e.innerHTML = `<i style="height:${{ fina: 3, media: 6, grossa: 11 }[esp]}px;background:${cor}"></i><small>${{ fina: "Fina", media: "Média", grossa: "Grossa" }[esp]}</small>`;
      el.querySelector('[data-a="desfazer"]').disabled = !desfazer.length;
      el.querySelector('[data-a="limpar"]').disabled = !formas.length;
      try { localStorage.setItem("anot.ferr", ferr); localStorage.setItem("anot.cor", cor); localStorage.setItem("anot.esp", esp); } catch (e) {}
    }
    const guardarPasso = () => { desfazer.push(formas.map(s => ({ ...s }))); mudou = true; };

    function fechar() {
      if (!aberto) return; aberto = false;
      window.removeEventListener("popstate", aoVoltar);
      el.remove(); document.body.style.overflow = "";
      if (img.close) img.close();
    }
    function aoVoltar() { fechar(); }           // botão "voltar" do Android fecha sem salvar
    window.addEventListener("popstate", aoVoltar);
    const sair = () => { fechar(); if (history.state && history.state.anot) history.back(); };

    // ---- toque na foto ----
    const ponto = e => { const r = cv.getBoundingClientRect(); return [(e.clientX - r.left) * cv.width / r.width, (e.clientY - r.top) * cv.height / r.height]; };
    let txtPos = null;
    cv.addEventListener("pointerdown", e => {
      e.preventDefault(); const [x, y] = ponto(e);
      if (ferr === "texto") {
        txtPos = [x, y];
        el.querySelector(".anot-ferr").hidden = true; const box = el.querySelector(".anot-texto"); box.hidden = false;
        const inp = box.querySelector("input"); inp.value = ""; inp.focus();
        return;
      }
      cv.setPointerCapture(e.pointerId);
      rascunho = ferr === "livre" ? { t: "livre", cor, esp: ESP[esp], pts: [[x, y]] } : { t: ferr, cor, esp: ESP[esp], x1: x, y1: y, x2: x, y2: y };
      redesenhar();
    });
    cv.addEventListener("pointermove", e => {
      if (!rascunho) return; const [x, y] = ponto(e);
      if (rascunho.t === "livre") rascunho.pts.push([x, y]); else { rascunho.x2 = x; rascunho.y2 = y; }
      redesenhar();
    });
    const soltar = () => {
      if (!rascunho) return;
      const r = rascunho; rascunho = null;
      const curto = r.t === "livre" ? r.pts.length < 3 : Math.hypot(r.x2 - r.x1, r.y2 - r.y1) < S * 0.015;
      if (!curto) { guardarPasso(); formas.push(r); }
      redesenhar(); atualizarBarra();
    };
    cv.addEventListener("pointerup", soltar); cv.addEventListener("pointercancel", soltar);

    const fecharTexto = () => { el.querySelector(".anot-texto").hidden = true; el.querySelector(".anot-ferr").hidden = false; txtPos = null; };
    const colocarTexto = () => {
      const t = el.querySelector(".anot-texto input").value.trim();
      if (t && txtPos) { guardarPasso(); formas.push({ t: "texto", cor, esp: ESP[esp], x1: txtPos[0], y1: txtPos[1], txt: t }); }
      fecharTexto(); redesenhar(); atualizarBarra();
    };
    el.querySelector(".anot-texto input").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); colocarTexto(); } });

    // ---- botões ----
    el.addEventListener("click", async e => {
      const b = e.target.closest("button"); if (!b) return;
      if (b.dataset.f) { ferr = b.dataset.f; atualizarBarra(); return; }
      if (b.dataset.c) { cor = b.dataset.c; atualizarBarra(); return; }
      const a = b.dataset.a;
      if (a === "esp") { esp = { fina: "media", media: "grossa", grossa: "fina" }[esp]; atualizarBarra(); }
      else if (a === "desfazer" && desfazer.length) { formas = desfazer.pop(); mudou = true; redesenhar(); atualizarBarra(); }
      else if (a === "limpar" && formas.length) { guardarPasso(); formas = []; redesenhar(); atualizarBarra(); }
      else if (a === "txtok") colocarTexto();
      else if (a === "txtnao") fecharTexto();
      else if (a === "cancelar") sair();
      else if (a === "salvar") {
        b.disabled = true; b.textContent = "Salvando…";
        if (mudou) {
          const r = await window.renderAnotada(base, formas);
          await aoSalvar({ ...r, original: formas.length ? base : null, anot: formas.length ? formas : [] });
        }
        sair();
      }
    });

    redesenhar(); atualizarBarra();
  };
})();
