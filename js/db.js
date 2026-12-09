// Banco de dados local do celular (IndexedDB). Tudo fica guardado no próprio aparelho,
// funciona sem internet e não se perde ao fechar o app ou reiniciar o celular.
const DB = (() => {
  const NOME = "ds-relatorios-obra", VERSAO = 1;
  let conexao;

  function abrir() {
    if (conexao) return conexao;
    conexao = new Promise((ok, erro) => {
      const req = indexedDB.open(NOME, VERSAO);
      req.onupgradeneeded = () => {
        const db = req.result;
        if (!db.objectStoreNames.contains("relatorios")) db.createObjectStore("relatorios", { keyPath: "id" });
        if (!db.objectStoreNames.contains("fotos")) {
          const f = db.createObjectStore("fotos", { keyPath: "id" });
          f.createIndex("relId", "relId");
        }
      };
      req.onsuccess = () => {
        const db = req.result;
        db.onversionchange = () => { db.close(); location.reload(); };
        ok(db);
      };
      req.onerror = () => { conexao = null; erro(req.error); };
    });
    return conexao;
  }

  async function tx(lojas, modo, fn) {
    const db = await abrir();
    return new Promise((ok, erro) => {
      const t = db.transaction(lojas, modo);
      let res;
      Promise.resolve(fn(t)).then(r => { res = r; });
      t.oncomplete = () => ok(res);           // só confirma depois de gravado em disco
      t.onerror = () => erro(t.error);
      t.onabort = () => erro(t.error || new Error("Gravação cancelada"));
    });
  }
  const pedido = r => new Promise((ok, erro) => { r.onsuccess = () => ok(r.result); r.onerror = () => erro(r.error); });

  return {
    // pede ao navegador para não apagar os dados quando o celular estiver com pouco espaço
    async persistir() { try { if (navigator.storage && navigator.storage.persist) return await navigator.storage.persist(); } catch (e) {} return false; },

    salvarRelatorio: r => tx(["relatorios"], "readwrite", t => { t.objectStore("relatorios").put(r); }),
    relatorio: id => tx(["relatorios"], "readonly", t => pedido(t.objectStore("relatorios").get(id))),
    relatorios: () => tx(["relatorios"], "readonly", t => pedido(t.objectStore("relatorios").getAll())),

    salvarFoto: f => tx(["fotos"], "readwrite", t => { t.objectStore("fotos").put(f); }),
    salvarFotos: lista => tx(["fotos"], "readwrite", t => { const s = t.objectStore("fotos"); lista.forEach(f => s.put(f)); }),
    foto: id => tx(["fotos"], "readonly", t => pedido(t.objectStore("fotos").get(id))),
    fotosDo: relId => tx(["fotos"], "readonly", t => pedido(t.objectStore("fotos").index("relId").getAll(relId)))
      .then(l => l.sort((a, b) => a.ordem - b.ordem)),
    contarFotos: relId => tx(["fotos"], "readonly", t => pedido(t.objectStore("fotos").index("relId").count(relId))),
    apagarFoto: id => tx(["fotos"], "readwrite", t => { t.objectStore("fotos").delete(id); }),

    async apagarRelatorio(id) {
      const fotos = await this.fotosDo(id);
      return tx(["relatorios", "fotos"], "readwrite", t => {
        t.objectStore("relatorios").delete(id);
        const s = t.objectStore("fotos"); fotos.forEach(f => s.delete(f.id));
      });
    },

    async tudo() {
      const rels = await this.relatorios(), fotos = [];
      for (const r of rels) fotos.push(...await this.fotosDo(r.id));
      return { rels, fotos };
    }
  };
})();
