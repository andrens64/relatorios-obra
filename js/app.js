// Relatórios fotográficos de obra · D.S Engenharia e Construções
const EMPRESA = "D.S Engenharia e Construções";
const $ = s => document.querySelector(s);
const pad = n => String(n).padStart(2, "0");
const hojeISO = () => { const d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); };
const dataBR = s => s ? s.split("-").reverse().join("/") : "";
const horaBR = ms => { const d = new Date(ms); return pad(d.getHours()) + ":" + pad(d.getMinutes()); };
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const SEMANA = ["domingo", "segunda-feira", "terça-feira", "quarta-feira", "quinta-feira", "sexta-feira", "sábado"];
const dataLonga = s => { const [a, m, d] = s.split("-").map(Number); return SEMANA[new Date(a, m - 1, d).getDay()] + ", " + dataBR(s); };

const ic = (d, s = 24) => `<svg viewBox="0 0 24 24" width="${s}" height="${s}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const IC = {
  mais: ic('<path d="M12 5v14M5 12h14"/>'),
  camera: ic('<path d="M4 8h3l2-3h6l2 3h3a1 1 0 0 1 1 1v10a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1z"/><circle cx="12" cy="13.5" r="3.5"/>'),
  galeria: ic('<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="9" cy="10" r="2"/><path d="M21 17l-5-5-9 8"/>'),
  pdf: ic('<path d="M7 3h7l4 4v14H7zM14 3v4h4M10 13h5M10 17h5"/>'),
  seguir: ic('<path d="M9 5l7 7-7 7"/>'),
  sobe: ic('<path d="M12 19V5M6 11l6-6 6 6"/>', 22),
  desce: ic('<path d="M12 5v14M6 13l6 6 6-6"/>', 22),
  lixo: ic('<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>', 22),
};

// ---------- aviso "Salvo" no topo ----------
let tSalvo;
function estado(tipo) {
  const el = $("#salvo"); el.hidden = false; clearTimeout(tSalvo);
  el.className = "salvo" + (tipo === "salvando" ? " salvando" : tipo === "erro" ? " erro" : "");
  el.textContent = tipo === "salvando" ? "Salvando…" : tipo === "erro" ? "Erro ao salvar" : "Salvo no celular";
}
function toast(msg, ms = 2600) {
  const t = document.createElement("div"); t.className = "toast"; t.textContent = msg;
  const dl = $("#dlg"); (dl.open ? dl : document.body).appendChild(t); setTimeout(() => t.remove(), ms);
}
async function gravar(fn) {
  estado("salvando");
  try { await fn(); estado("ok"); }
  catch (e) { console.error(e); estado("erro"); toast("Não foi possível salvar. Verifique o espaço livre do celular."); }
}

// ---------- diálogo simples ----------
function dialogo(html, aoAbrir) {
  const d = $("#dlg"); d.innerHTML = html;
  d.querySelectorAll("[data-fechar]").forEach(b => b.onclick = () => d.close());
  if (aoAbrir) aoAbrir(d);
  if (!d.open) d.showModal();
  return d;
}
const confirmar = (titulo, texto, ok = "Excluir") => new Promise(res => {
  const d = dialogo(`<h2>${titulo}</h2><p>${texto}</p><div class="row"><button class="btn" data-fechar>Cancelar</button><button class="btn p" id="dOk">${ok}</button></div>`);
  let r = false; $("#dOk").onclick = () => { r = true; d.close(); };
  d.addEventListener("close", () => res(r), { once: true });
});

// ---------- navegação (#/ , #/novo , #/r/<id>) ----------
function ir(h) { if (location.hash === h) rota(); else location.hash = h; }
window.addEventListener("hashchange", rota);
$("#voltar").onclick = () => { salvarPendente(); ir("#/"); };

async function rota() {
  salvarPendente();
  const h = location.hash || "#/";
  $("#voltar").hidden = h === "#/";
  window.scrollTo(0, 0);
  if (h === "#/novo") return telaNovo();
  const m = h.match(/^#\/r\/(.+)$/);
  if (m) return telaRelatorio(decodeURIComponent(m[1]));
  return telaInicio();
}

// ---------- TELA INICIAL ----------
async function telaInicio() {
  const rels = (await DB.relatorios()).sort((a, b) => b.data.localeCompare(a.data) || b.atualizadoEm - a.atualizadoEm);
  const abertos = rels.filter(r => r.status !== "concluido"), hist = rels.filter(r => r.status === "concluido");
  const qtd = {}; for (const r of rels) qtd[r.id] = await DB.contarFotos(r.id);
  const hoje = hojeISO();

  const cartao = r => `<div class="box andamento"><div class="pad" style="padding-top:18px">
      <span class="tag h">Em andamento${r.data === hoje ? " · hoje" : ""}</span>
      <div class="rel-t">${esc(r.obra)}</div>
      <p class="meta">${esc(r.local)}${r.local ? " · " : ""}${dataBR(r.data)}</p>
      <p class="meta">${qtd[r.id]} foto(s)${r.ultimaFoto ? " · última às " + horaBR(r.ultimaFoto) : ""}</p>
      <button class="btn p g" data-abrir="${r.id}" style="margin-top:16px">Continuar relatório ${IC.seguir}</button>
    </div></div>`;

  $("#tela").innerHTML = `
    <div class="top"><h1>Relatórios fotográficos de obra</h1><p>${dataLonga(hoje)}</p>
      <button class="btn g" id="novo">${IC.mais} Novo relatório</button></div>
    ${abertos.length ? `<h2 class="sec">Em andamento</h2>${abertos.map(cartao).join("")}` : ""}
    <div class="box"><h2>Histórico</h2>
      ${hist.length ? `<ul class="lista">${hist.map(r => `<li><button data-abrir="${r.id}"><span class="t"><b>${esc(r.obra)}</b><small>${dataBR(r.data)} · ${esc(r.local || "sem local")} · ${qtd[r.id]} foto(s)</small></span><span class="tag k">Concluído</span></button></li>`).join("")}</ul>`
        : `<div class="empty">Os relatórios concluídos aparecem aqui. Você pode reabrir e editar quando quiser.</div>`}
    </div>
    <div class="box"><h2>Backup</h2><div class="pad">
      <p class="meta" style="margin-bottom:14px">Tudo fica guardado só neste celular. De vez em quando, salve um backup (no Google Drive, WhatsApp ou e-mail) para não perder nada se trocar de celular ou limpar os dados.</p>
      <div class="row"><button class="btn sm" id="bkSalvar" style="flex:1">Salvar backup</button><button class="btn sm" id="bkRest" style="flex:1">Restaurar backup</button></div>
      <input type="file" id="bkArq" accept=".json,application/json" hidden>
    </div></div>`;
  $("#novo").onclick = () => ir("#/novo");
  $("#bkSalvar").onclick = salvarBackup;
  $("#bkRest").onclick = () => $("#bkArq").click();
  $("#bkArq").onchange = e => { const f = e.target.files[0]; e.target.value = ""; if (f) restaurarBackup(f); };
  document.querySelectorAll("[data-abrir]").forEach(b => b.onclick = () => ir("#/r/" + encodeURIComponent(b.dataset.abrir)));
}

// ---------- NOVO RELATÓRIO ----------
async function telaNovo() {
  const rels = await DB.relatorios();
  const ult = rels.sort((a, b) => b.criadoEm - a.criadoEm)[0] || {};
  const lista = k => [...new Set(rels.map(r => r[k]).filter(Boolean))].map(v => `<option value="${esc(v)}">`).join("");
  $("#tela").innerHTML = `
    <div class="top"><h1>Novo relatório</h1><p>Preencha os dados. Depois é só ir adicionando as fotos ao longo do dia.</p></div>
    <form class="box" id="fNovo"><div class="pad" style="padding-top:18px">
      <label class="campo">Obra<input name="obra" required list="lObra" autocomplete="off" autocapitalize="words" value="${esc(ult.obra || "")}" placeholder="Nome da obra"></label>
      <label class="campo">Local<input name="local" list="lLocal" autocomplete="off" autocapitalize="words" value="${esc(ult.local || "")}" placeholder="Endereço ou trecho da obra"></label>
      <label class="campo">Data<input name="data" type="date" required value="${hojeISO()}"></label>
      <label class="campo">Responsável<input name="responsavel" list="lResp" autocomplete="off" autocapitalize="words" value="${esc(ult.responsavel || "")}" placeholder="Quem fez a vistoria"></label>
      <button class="btn p g">Criar relatório ${IC.seguir}</button>
    </div></form>
    <datalist id="lObra">${lista("obra")}</datalist><datalist id="lLocal">${lista("local")}</datalist><datalist id="lResp">${lista("responsavel")}</datalist>`;
  $("#fNovo").onsubmit = async e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target)), agora = Date.now();
    const r = { id: uid(), obra: d.obra.trim(), local: d.local.trim(), data: d.data, responsavel: d.responsavel.trim(), obs: "", status: "andamento", criadoEm: agora, atualizadoEm: agora, ultimaFoto: 0 };
    await gravar(() => DB.salvarRelatorio(r));
    history.replaceState(null, "", "#/r/" + encodeURIComponent(r.id)); rota();
  };
}

// ---------- RELATÓRIO (etapa 1: dados e observações; fotos na etapa 2) ----------
let REL = null;          // relatório aberto
let pendente = null;     // gravação aguardando (enquanto a pessoa digita/dita)
let tPend;

let chavePend = "";
function agendar(chave, fn) {    // salva 0,4 s depois que a pessoa para de digitar/ditar
  if (pendente && chavePend !== chave) salvarPendente();   // mudou de campo: grava o anterior na hora
  pendente = fn; chavePend = chave; estado("salvando"); clearTimeout(tPend);
  tPend = setTimeout(salvarPendente, 400);
}
function salvarPendente() {
  clearTimeout(tPend);
  if (!pendente) return;
  const fn = pendente; pendente = null;
  gravar(fn);
}
// salva na hora se o app for fechado, minimizado ou o celular bloqueado
document.addEventListener("visibilitychange", () => { if (document.visibilityState === "hidden") salvarPendente(); });
window.addEventListener("pagehide", salvarPendente);

function campoRel(k) {
  return e => {
    REL[k] = e.target.value; REL.atualizadoEm = Date.now();
    if (k === "obra") $(".top h1").textContent = REL.obra || "Relatório";
    if (k === "data" && REL.data) $(".top p").textContent = dataLonga(REL.data);
    const copia = { ...REL };
    agendar("rel", () => DB.salvarRelatorio(copia));
  };
}
const tocarRel = () => { REL.atualizadoEm = Date.now(); const c = { ...REL }; return DB.salvarRelatorio(c); };

// ---------- FOTOS ----------
let FOTOS = [], URLS = [];

// Reduz a foto (lado maior 1600 px, JPEG) já na hora: fica leve no celular e nítida no PDF.
async function comprimir(arquivo, lado = 1600, qualidade = 0.82, girar = 0) {
  let img;
  try { img = await createImageBitmap(arquivo, { imageOrientation: "from-image" }); }
  catch (e) {
    img = await new Promise((ok, erro) => { const i = new Image(); i.onload = () => ok(i); i.onerror = erro; i.src = URL.createObjectURL(arquivo); });
  }
  const w0 = img.width, h0 = img.height, k = Math.min(1, lado / Math.max(w0, h0));
  const w = Math.round(w0 * k), h = Math.round(h0 * k), deitar = girar % 180 !== 0;
  const c = document.createElement("canvas");
  c.width = deitar ? h : w; c.height = deitar ? w : h;
  const g = c.getContext("2d");
  g.translate(c.width / 2, c.height / 2); g.rotate(girar * Math.PI / 180);
  g.drawImage(img, -w / 2, -h / 2, w, h);
  if (img.close) img.close();
  const blob = await new Promise(ok => c.toBlob(ok, "image/jpeg", qualidade));
  return { blob, w: c.width, h: c.height };
}

async function adicionarArquivos(lista, daCamera) {
  const arquivos = [...lista].filter(f => /^image\//.test(f.type) || /\.(jpe?g|png|heic|webp)$/i.test(f.name));
  if (!arquivos.length) return;
  estado("salvando");
  let ultimoId;
  for (const arq of arquivos) {
    try {
      const { blob, w, h } = await comprimir(arq);
      // hora: na câmera é agora; na galeria usamos a data do arquivo (quando a foto foi tirada)
      const hora = daCamera ? Date.now() : (arq.lastModified || Date.now());
      const ordem = FOTOS.length ? Math.max(...FOTOS.map(f => f.ordem)) + 1 : 1;
      const foto = { id: uid(), relId: REL.id, blob, w, h, hora, desc: "", ordem };
      await DB.salvarFoto(foto);                  // gravado no celular antes de aparecer na tela
      FOTOS.push(foto); ultimoId = foto.id;
      REL.ultimaFoto = Math.max(REL.ultimaFoto || 0, hora);
      await tocarRel();
    } catch (e) {
      console.error(e); estado("erro");
      toast("Não consegui ler uma das fotos. Tente de novo.");
    }
  }
  estado("ok");
  desenharFotos();
  if (ultimoId) {
    const card = document.getElementById("f-" + ultimoId);
    card.scrollIntoView({ behavior: "smooth", block: "start" });
    toast(arquivos.length > 1 ? arquivos.length + " fotos salvas" : "Foto salva. Toque na descrição para ditar.");
  }
}

function escolherFoto() {
  dialogo(`<h2>Adicionar foto</h2>
    <div style="display:grid;gap:12px">
      <button class="btn p g" id="dCam">${IC.camera} Tirar foto</button>
      <button class="btn g" id="dGal">${IC.galeria} Escolher da galeria</button>
      <button class="btn" data-fechar>Cancelar</button>
    </div>`, d => {
    $("#dCam").onclick = () => { d.close(); $("#inCam").click(); };
    $("#dGal").onclick = () => { d.close(); $("#inGal").click(); };
  });
}

function desenharFotos() {
  URLS.forEach(u => URL.revokeObjectURL(u)); URLS = [];
  const el = $("#fotos");
  if (!FOTOS.length) {
    el.innerHTML = `<div class="box"><div class="empty">Nenhuma foto ainda.<br>Toque em <b>Adicionar foto</b> lá embaixo.</div></div>`;
    return;
  }
  el.innerHTML = `<h2 class="sec">Fotos (${FOTOS.length})</h2>` + FOTOS.map((f, i) => {
    const u = URL.createObjectURL(f.blob); URLS.push(u);
    return `<section class="foto" id="f-${f.id}">
      <div class="foto-cab"><b>Foto ${i + 1}</b><span class="hora">· ${horaBR(f.hora)}</span>
        <span class="acoes">
          <button class="ib" data-sobe="${f.id}" aria-label="Mover para cima" ${i === 0 ? "disabled" : ""}>${IC.sobe}</button>
          <button class="ib" data-desce="${f.id}" aria-label="Mover para baixo" ${i === FOTOS.length - 1 ? "disabled" : ""}>${IC.desce}</button>
          <button class="ib" data-gira="${f.id}" aria-label="Girar foto">${ic('<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>', 22)}</button>
          <button class="ib d" data-apaga="${f.id}" aria-label="Excluir foto">${IC.lixo}</button>
        </span></div>
      <div class="fimg"><img src="${u}" alt="Foto ${i + 1}" loading="lazy" data-anota="${f.id}">
        <button class="anotar" data-anota="${f.id}">${ic('<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M14 6l4 4"/>', 20)} ${f.anot && f.anot.length ? "Editar anotações" : "Anotar"}</button></div>
      <textarea data-desc="${f.id}" rows="4" autocapitalize="sentences" autocorrect="on" spellcheck="true" enterkeyhint="done"
        placeholder="Descrição da foto: toque aqui e use o microfone do teclado">${esc(f.desc)}</textarea>
    </section>`;
  }).join("");

  el.querySelectorAll("[data-desc]").forEach(t => t.addEventListener("input", () => {
    const f = FOTOS.find(x => x.id === t.dataset.desc); f.desc = t.value;
    const copia = { ...f };
    agendar("foto:" + f.id, async () => { await DB.salvarFoto(copia); await tocarRel(); });
  }));
  el.querySelectorAll("[data-sobe],[data-desce]").forEach(b => b.onclick = async () => {
    salvarPendente();
    const id = b.dataset.sobe || b.dataset.desce, i = FOTOS.findIndex(x => x.id === id), j = b.dataset.sobe ? i - 1 : i + 1;
    if (j < 0 || j >= FOTOS.length) return;
    const a = FOTOS[i], c = FOTOS[j];[a.ordem, c.ordem] = [c.ordem, a.ordem];
    FOTOS.sort((x, y) => x.ordem - y.ordem);
    await gravar(async () => { await DB.salvarFotos([a, c]); await tocarRel(); });
    desenharFotos();
    document.getElementById("f-" + id).scrollIntoView({ block: "center" });
  });
  el.querySelectorAll("[data-anota]").forEach(b => b.onclick = () => {
    salvarPendente();
    const f = FOTOS.find(x => x.id === b.dataset.anota), n = FOTOS.indexOf(f) + 1;
    abrirAnotacao(f, "Anotar foto " + n, async r => {
      Object.assign(f, r);
      await gravar(async () => { await DB.salvarFoto({ ...f }); await tocarRel(); });
      desenharFotos();
      document.getElementById("f-" + f.id).scrollIntoView({ block: "center" });
    });
  });
  el.querySelectorAll("[data-gira]").forEach(b => b.onclick = async () => {
    salvarPendente();
    const f = FOTOS.find(x => x.id === b.dataset.gira);
    b.disabled = true;
    if (f.original && f.anot && f.anot.length) {      // foto anotada: gira a original e as anotações juntas
      const H = (await createImageBitmap(f.original)).height;
      const o = await comprimir(f.original, 1600, 0.88, 90);
      f.original = o.blob; f.anot = girarAnotacoes(f.anot, H);
      Object.assign(f, await renderAnotada(f.original, f.anot));
    } else {
      const r = await comprimir(f.blob, 1600, 0.85, 90);
      Object.assign(f, r);
    }
    await gravar(async () => { await DB.salvarFoto({ ...f }); await tocarRel(); });
    desenharFotos();
    document.getElementById("f-" + f.id).scrollIntoView({ block: "center" });
  });
  el.querySelectorAll("[data-apaga]").forEach(b => b.onclick = async () => {
    salvarPendente();
    const i = FOTOS.findIndex(x => x.id === b.dataset.apaga);
    if (!await confirmar("Excluir foto?", `A Foto ${i + 1} e a descrição dela serão apagadas. Isso não pode ser desfeito.`)) return;
    const [f] = FOTOS.splice(i, 1);
    await gravar(async () => { await DB.apagarFoto(f.id); await tocarRel(); });
    desenharFotos();
  });
}

async function telaRelatorio(id) {
  REL = await DB.relatorio(id);
  if (!REL) { toast("Relatório não encontrado."); return ir("#/"); }
  $("#tela").innerHTML = `
    <div class="top"><h1>${esc(REL.obra) || "Relatório"}</h1><p>${dataLonga(REL.data)}</p></div>
    <div id="status"></div>
    <details class="box dados" id="dados"><summary><span>Dados do relatório</span><small>${esc(REL.responsavel || "")}${REL.local ? " · " + esc(REL.local) : ""}</small><em>Editar</em></summary><div class="pad">
      <label class="campo">Obra<input data-k="obra" autocapitalize="words" value="${esc(REL.obra)}"></label>
      <label class="campo">Local<input data-k="local" autocapitalize="words" value="${esc(REL.local)}"></label>
      <label class="campo">Data<input data-k="data" type="date" value="${REL.data}"></label>
      <label class="campo" style="margin-bottom:0">Responsável<input data-k="responsavel" autocapitalize="words" value="${esc(REL.responsavel)}"></label>
    </div></details>
    <div id="fotos"></div>
    <button class="btn g" id="addMeio" style="margin-bottom:16px">${IC.camera} Adicionar foto</button>
    <div class="box"><h2>Observações gerais</h2><div class="pad">
      <textarea id="obs" rows="5" autocapitalize="sentences" autocorrect="on" spellcheck="true" placeholder="Toque aqui e use o microfone do teclado para ditar">${esc(REL.obs)}</textarea>
    </div></div>
    <button class="btn d" id="apagaRel" style="margin-top:28px">${IC.lixo} Excluir este relatório</button>
    <input type="file" id="inCam" accept="image/*" capture="environment" hidden>
    <input type="file" id="inGal" accept="image/*" multiple hidden>
    <div class="barra"><div class="row">
      <button class="btn p g" id="addFoto">${IC.camera} Adicionar foto</button>
      <button class="btn g" id="gerar" style="flex:.8">${IC.pdf} Gerar PDF</button>
    </div></div>`;
  document.querySelectorAll("[data-k]").forEach(i => i.addEventListener("input", campoRel(i.dataset.k)));
  $("#obs").addEventListener("input", campoRel("obs"));
  $("#addFoto").onclick = $("#addMeio").onclick = escolherFoto;
  $("#inCam").onchange = e => { adicionarArquivos(e.target.files, true); e.target.value = ""; };
  $("#inGal").onchange = e => { adicionarArquivos(e.target.files, false); e.target.value = ""; };
  $("#gerar").onclick = () => { salvarPendente(); if (window.abrirPDF) abrirPDF(REL, FOTOS); else toast("O PDF chega na etapa 3."); };
  $("#apagaRel").onclick = async () => {
    salvarPendente();
    if (!await confirmar("Excluir relatório?", `O relatório “${esc(REL.obra)}” de ${dataBR(REL.data)} e todas as ${FOTOS.length} foto(s) serão apagados deste celular. Isso não pode ser desfeito.`)) return;
    await gravar(() => DB.apagarRelatorio(REL.id));
    toast("Relatório excluído."); ir("#/");
  };
  mostrarStatus();
  FOTOS = await DB.fotosDo(REL.id);
  if (!FOTOS.length) $("#dados").open = true;   // relatório novo: dados abertos; depois ficam recolhidos
  desenharFotos();
}

// faixa "Concluído" com opção de reabrir
function mostrarStatus() {
  const el = $("#status"); if (!el || !REL) return;
  if (REL.status !== "concluido") { el.innerHTML = ""; return; }
  el.innerHTML = `<div class="box concl"><span class="tag k">Concluído</span><span class="meta">${REL.pdfEm ? "PDF gerado às " + horaBR(REL.pdfEm) + " de " + new Date(REL.pdfEm).toLocaleDateString("pt-BR") : ""}</span>
    <button class="btn sm" id="reabrir">Voltar para “em andamento”</button></div>`;
  $("#reabrir").onclick = async () => { REL.status = "andamento"; await gravar(tocarRel); mostrarStatus(); toast("Relatório voltou para “Em andamento”."); };
}

// ---------- BACKUP ----------
const blobParaURL = b => new Promise(ok => { const r = new FileReader(); r.onload = () => ok(r.result); r.readAsDataURL(b); });
async function salvarBackup() {
  const { rels, fotos } = await DB.tudo();
  if (!rels.length) return toast("Ainda não há relatórios para salvar.");
  toast("Preparando backup…");
  const f2 = []; for (const f of fotos) f2.push({ ...f, blob: await blobParaURL(f.blob), original: f.original ? await blobParaURL(f.original) : null });
  const json = JSON.stringify({ app: "ds-relatorios-obra", versao: 1, geradoEm: new Date().toISOString(), relatorios: rels, fotos: f2 });
  const arq = new File([json], `Backup-Relatorios-DS-${hojeISO().split("-").reverse().join("-")}.json`, { type: "application/json" });
  if (navigator.canShare && navigator.canShare({ files: [arq] })) {
    try { await navigator.share({ files: [arq], title: arq.name }); return; } catch (e) { if (e.name === "AbortError") return; }
  }
  const a = document.createElement("a"); a.href = URL.createObjectURL(arq); a.download = arq.name; document.body.appendChild(a); a.click(); a.remove();
  toast("Backup salvo em Downloads.");
}
async function restaurarBackup(arquivo) {
  try {
    const d = JSON.parse(await arquivo.text());
    if (d.app !== "ds-relatorios-obra") throw new Error("arquivo não é um backup deste app");
    if (!await confirmar("Restaurar backup?", `${d.relatorios.length} relatório(s) e ${d.fotos.length} foto(s) serão adicionados. Relatórios iguais aos deste celular serão substituídos pela versão do backup.`, "Restaurar")) return;
    await gravar(async () => {
      for (const r of d.relatorios) await DB.salvarRelatorio(r);
      const paraBlob = async u => (await fetch(u)).blob();
      for (const f of d.fotos) await DB.salvarFoto({ ...f, blob: await paraBlob(f.blob), original: f.original ? await paraBlob(f.original) : null });
    });
    toast("Backup restaurado."); rota();
  } catch (e) { console.error(e); toast("Não foi possível restaurar: " + e.message, 4000); }
}

// ---------- início ----------
DB.persistir();
if ("serviceWorker" in navigator) window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(e => console.warn("SW", e)));
rota();
