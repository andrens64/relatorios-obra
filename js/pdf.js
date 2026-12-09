// Geração do PDF no próprio celular (sem internet, sem servidor) com a biblioteca jsPDF.
(() => {
  const ACC = [95, 130, 150], INK = [22, 22, 22], MUTE = [106, 111, 115], LINHA = [220, 220, 216], SOFT = [246, 246, 244];
  const PW = 210, PH = 297, M = 15, CW = PW - 2 * M;        // A4 em milímetros
  const TOPO = 30, BASE = PH - 16;                          // área útil entre cabeçalho e rodapé

  const opcoes = () => { try { return { porPagina: 2, horarios: true, ...JSON.parse(localStorage.getItem("pdf.opcoes") || "{}") }; } catch (e) { return { porPagina: 2, horarios: true }; } };
  const guardar = o => { try { localStorage.setItem("pdf.opcoes", JSON.stringify(o)); } catch (e) {} };

  // reduz a foto só para o PDF (o original fica guardado no celular)
  async function paraPDF(foto) {
    const img = await createImageBitmap(foto.blob);
    const k = Math.min(1, 1400 / Math.max(img.width, img.height));
    const c = document.createElement("canvas");
    c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
    c.getContext("2d").drawImage(img, 0, 0, c.width, c.height);
    if (img.close) img.close();
    return { url: c.toDataURL("image/jpeg", 0.72), w: c.width, h: c.height };
  }

  function nomeArquivo(rel) {
    const limpo = (rel.obra || "obra").normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^A-Za-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 40);
    return `Relatorio-${limpo}-${rel.data.split("-").reverse().join("-")}.pdf`;
  }

  // fonte Inter (a mesma do app) embutida no PDF; aceita acentos, º, ², ³ etc.
  let FONTES;
  async function carregarFontes() {
    if (FONTES !== undefined) return FONTES;
    try {
      const b64 = async u => { const buf = new Uint8Array(await (await fetch(u)).arrayBuffer()); let s = ""; for (let i = 0; i < buf.length; i += 8192) s += String.fromCharCode.apply(null, buf.subarray(i, i + 8192)); return btoa(s); };
      FONTES = { normal: await b64("fontes/inter-400.ttf"), bold: await b64("fontes/inter-700.ttf") };
    } catch (e) { console.warn("Fonte Inter indisponível, usando Helvetica", e); FONTES = null; }
    return FONTES;
  }

  async function montar(rel, fotos, op, progresso) {
    const { jsPDF } = window.jspdf;
    const doc = new jsPDF({ unit: "mm", format: "a4", compress: true });
    const F = await carregarFontes(); let FAM = "helvetica";
    if (F) {
      doc.addFileToVFS("Inter-Regular.ttf", F.normal); doc.addFont("Inter-Regular.ttf", "Inter", "normal");
      doc.addFileToVFS("Inter-Bold.ttf", F.bold); doc.addFont("Inter-Bold.ttf", "Inter", "bold");
      FAM = "Inter";
    }
    doc.setProperties({ title: `Relatório fotográfico - ${rel.obra} - ${dataBR(rel.data)}`, author: EMPRESA, creator: EMPRESA });
    const cor = (c, tipo = "text") => tipo === "text" ? doc.setTextColor(...c) : tipo === "fill" ? doc.setFillColor(...c) : doc.setDrawColor(...c);
    const fonte = (peso, tam) => { doc.setFont(FAM, peso); doc.setFontSize(tam); };

    function cabecalho() {
      fonte("bold", 15); cor(INK); doc.text("D.S ENGENHARIA", M, 15);
      fonte("bold", 7); cor(ACC); doc.setCharSpace(1.6); doc.text("E CONSTRUÇÕES", M, 19.5); doc.setCharSpace(0);
      fonte("bold", 8); cor(MUTE); doc.text("RELATÓRIO FOTOGRÁFICO DE OBRA", PW - M, 15, { align: "right" });
      fonte("normal", 8); doc.text(dataBR(rel.data), PW - M, 19.5, { align: "right" });
      cor(ACC, "draw"); doc.setLineWidth(0.8); doc.line(M, 23, PW - M, 23);
    }
    function novaPagina() { doc.addPage(); cabecalho(); return TOPO; }

    // ---- página 1: título e dados ----
    cabecalho();
    let y = TOPO;
    cor(ACC, "fill"); doc.roundedRect(M, y, CW, 15, 2, 2, "F");
    fonte("bold", 14); cor([255, 255, 255]); doc.text("Relatório fotográfico de obra", M + 6, y + 9.8);
    y += 20;
    const campos = [["OBRA", rel.obra], ["LOCAL", rel.local || "–"], ["DATA", dataBR(rel.data)], ["RESPONSÁVEL", rel.responsavel || "–"]];
    const colW = (CW - 6) / 2;
    const linhas = campos.map(([, v]) => { fonte("normal", 10.5); return doc.splitTextToSize(String(v), colW - 8); });
    const altLinha = i => 11 + Math.max(linhas[i].length, linhas[i + 1] ? linhas[i + 1].length : 1) * 4.6;
    const hDados = altLinha(0) + altLinha(2) + 4;
    cor(SOFT, "fill"); cor(LINHA, "draw"); doc.setLineWidth(0.3); doc.roundedRect(M, y, CW, hDados, 2, 2, "FD");
    let yy = y + 7;
    for (let i = 0; i < 4; i += 2) {
      for (let j = 0; j < 2; j++) {
        const x = M + 5 + j * (colW + 6);
        fonte("bold", 7.5); cor(MUTE); doc.text(campos[i + j][0], x, yy);
        fonte(i + j === 0 ? "bold" : "normal", 10.5); cor(INK); doc.text(linhas[i + j], x, yy + 5);
      }
      yy += altLinha(i);
    }
    y += hDados + 4;
    fonte("normal", 9); cor(MUTE); doc.text(`${fotos.length} foto(s) registrada(s)`, M, y + 2);
    y += 8;

    // ---- fotos ----
    const util = BASE - TOPO, slotH = op.porPagina === 2 ? (util - 6) / 2 : util;
    for (let i = 0; i < fotos.length; i++) {
      progresso(i + 1, fotos.length);
      const f = fotos[i];
      fonte("normal", 10);
      const desc = f.desc && f.desc.trim() ? doc.splitTextToSize(f.desc.trim(), CW) : [];
      const hTexto = 7 + desc.length * 4.5 + 3;
      let altura = Math.min(slotH, BASE - y);
      // se não couber uma foto com tamanho razoável, vai para a próxima página
      if (altura - hTexto < 55 || (y > TOPO + 1 && altura < slotH * 0.6)) { y = novaPagina(); altura = slotH; }
      const img = await paraPDF(f);
      const boxH = Math.max(40, altura - hTexto - 4);
      const k = Math.min(CW / img.w, boxH / img.h), w = img.w * k, h = img.h * k, x = M + (CW - w) / 2;
      cor(SOFT, "fill"); doc.rect(M, y, CW, h, "F");
      doc.addImage(img.url, "JPEG", x, y, w, h, undefined, "NONE");
      cor(LINHA, "draw"); doc.setLineWidth(0.2); doc.rect(x, y, w, h);
      let ty = y + h + 5.5;
      fonte("bold", 10); cor(ACC); const rot = `FOTO ${i + 1}`; doc.text(rot, M, ty);
      if (op.horarios) { const rw = doc.getTextWidth(rot); fonte("normal", 9.5); cor(MUTE); doc.text(`·  ${horaBR(f.hora)}`, M + rw + 2, ty); }
      fonte("normal", 10); cor(INK);
      let ly = ty + 5;
      for (const l of desc) { if (ly > BASE) { ly = novaPagina() + 4; fonte("normal", 10); cor(INK); } doc.text(l, M, ly); ly += 4.5; }
      y = Math.max(ty, ly - 4.5) + 7;
    }

    // ---- observações gerais ----
    const obs = (rel.obs || "").trim();
    fonte("normal", 10);
    const lObs = doc.splitTextToSize(obs || "Sem observações.", CW - 10);
    if (y + 20 > BASE) y = novaPagina();
    fonte("bold", 9); cor(INK); doc.text("OBSERVAÇÕES GERAIS", M, y + 4); y += 8;
    fonte("normal", 10); cor(obs ? INK : MUTE);
    let bloco = [], inicio = y;
    const fecharBloco = () => { if (!bloco.length) return; cor(LINHA, "draw"); doc.setLineWidth(0.3); doc.roundedRect(M, inicio, CW, bloco.length * 4.6 + 7, 2, 2, "S"); bloco.forEach((l, k) => doc.text(l, M + 5, inicio + 6 + k * 4.6)); };
    for (const l of lObs) {
      if (inicio + (bloco.length + 1) * 4.6 + 7 > BASE) { fecharBloco(); bloco = []; inicio = novaPagina(); fonte("normal", 10); cor(obs ? INK : MUTE); }
      bloco.push(l);
    }
    fecharBloco();
    y = inicio + bloco.length * 4.6 + 7 + 6;

    // ---- assinatura ----
    if (y + 38 > BASE) y = novaPagina();
    y = Math.max(y + 20, Math.min(BASE - 18, y + 26));
    cor(INK, "draw"); doc.setLineWidth(0.3);
    const aw = 85, ax = (PW - aw) / 2;
    doc.line(ax, y, ax + aw, y);
    fonte("bold", 10); cor(INK); doc.text(rel.responsavel || "Responsável", PW / 2, y + 5, { align: "center" });
    fonte("normal", 8.5); cor(MUTE); doc.text("Responsável · " + EMPRESA, PW / 2, y + 9.5, { align: "center" });

    // ---- rodapé com número da página ----
    const n = doc.getNumberOfPages();
    for (let p = 1; p <= n; p++) {
      doc.setPage(p);
      cor(LINHA, "draw"); doc.setLineWidth(0.3); doc.line(M, PH - 11, PW - M, PH - 11);
      fonte("normal", 8); cor(MUTE);
      doc.text(`${EMPRESA}  ·  ${rel.obra}`.slice(0, 95), M, PH - 6.5);
      doc.text(`Página ${p} de ${n}`, PW - M, PH - 6.5, { align: "right" });
    }
    return doc.output("blob");
  }

  async function compartilhar(arquivo) {
    if (navigator.canShare && navigator.canShare({ files: [arquivo] })) {
      try { await navigator.share({ files: [arquivo], title: arquivo.name }); return; }
      catch (e) { if (e.name === "AbortError") return; }
    }
    baixar(arquivo);
  }
  function baixar(arquivo) {
    const a = document.createElement("a"); a.href = URL.createObjectURL(arquivo); a.download = arquivo.name;
    document.body.appendChild(a); a.click(); a.remove();
    setTimeout(() => URL.revokeObjectURL(a.href), 60000);
  }

  window.abrirPDF = (rel, fotos) => {
    const op = opcoes();
    if (!fotos.length) return toast("Adicione pelo menos uma foto antes de gerar o PDF.");
    const semDesc = fotos.filter(f => !(f.desc || "").trim()).length;
    dialogo(`<h2>Gerar PDF</h2>
      <p>${fotos.length} foto(s)${semDesc ? ` · <b style="color:var(--warn)">${semDesc} sem descrição</b>` : ""}</p>
      <label class="opc"><input type="radio" name="pp" value="1" ${op.porPagina === 1 ? "checked" : ""}> 1 foto por página (fotos maiores)</label>
      <label class="opc"><input type="radio" name="pp" value="2" ${op.porPagina === 2 ? "checked" : ""}> 2 fotos por página (PDF menor)</label>
      <label class="opc"><input type="checkbox" id="pHor" ${op.horarios ? "checked" : ""}> Mostrar o horário de cada foto</label>
      <div class="row" style="margin-top:14px"><button class="btn" data-fechar>Cancelar</button><button class="btn p" id="pGo">Gerar PDF</button></div>
      <p class="aviso" id="pProg" hidden></p>`, d => {
      $("#pGo").onclick = async () => {
        const o = { porPagina: +d.querySelector("[name=pp]:checked").value, horarios: $("#pHor").checked };
        guardar(o);
        $("#pGo").disabled = true; const pr = $("#pProg"); pr.hidden = false;
        try {
          const blob = await montar(rel, fotos, o, (i, n) => { pr.textContent = `Preparando foto ${i} de ${n}…`; });
          const arquivo = new File([blob], nomeArquivo(rel), { type: "application/pdf" });
          rel.status = "concluido"; rel.pdfEm = Date.now();
          await DB.salvarRelatorio({ ...rel });
          const kb = blob.size / 1024, tam = kb > 1024 ? (kb / 1024).toFixed(1).replace(".", ",") + " MB" : Math.round(kb) + " KB";
          dialogo(`<h2>PDF pronto</h2><p>${arquivo.name}<br>${tam} · relatório marcado como concluído.<br>Toque em Compartilhar e escolha WhatsApp ou e-mail.</p>
            <div style="display:grid;gap:12px">
              <button class="btn p g" id="pShare">Compartilhar</button>
              <button class="btn" id="pSave">Salvar / abrir o PDF</button>
              <button class="btn" data-fechar>Fechar</button>
            </div>`, () => {
            $("#pShare").onclick = () => compartilhar(arquivo);
            $("#pSave").onclick = () => baixar(arquivo);
          });
          $("#dlg").addEventListener("close", () => { if (window.mostrarStatus) mostrarStatus(); }, { once: true });
        } catch (e) {
          console.error(e); pr.textContent = "Não foi possível gerar o PDF: " + e.message; $("#pGo").disabled = false;
        }
      };
    });
  };
  window._montarPDF = montar;  // usado nos testes
})();
