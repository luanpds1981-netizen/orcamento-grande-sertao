/* Executa o painel fora do Claude (GitHub Pages ou servidor local).
   Recria a API "dash" e o banco de dados ("db") que o Claude fornece,
   lendo os arquivos de dados/ e guardando contratos e realocações no navegador. */
(function () {
  const FONTES = {
    orcado_total: { arquivo: 'dados/orcado_total.csv', tipo: 'csv' },
    orcado_mensal: { arquivo: 'dados/orcado_mensal.csv', tipo: 'csv' },
    incorrido: { arquivo: 'dados/incorrido.csv', tipo: 'csv' },
    pagamentos: { arquivo: 'dados/pagamentos.json', tipo: 'json' },
    bid: { arquivo: 'dados/bid.csv', tipo: 'csv' },
    orcado_sublinhas: { arquivo: 'dados/orcado_mensal_sublinhas.csv', tipo: 'csv' },
    contratos: { colecao: 'data/gs/contratos' },
    realocacoes: { colecao: 'data/gs/realocacoes' },
    reducoes: { colecao: 'data/gs/reducoes' },
    importacoes: { colecao: 'data/gs/importacoes' }
  };
  const PARAMS_PADRAO = { empresa: '', b_fornecedor: '', b_linha: '', b_sublinha: '', b_valor: '', b_de: '', b_ate: '', b_empresa: '' };
  const CHAVE = 'gs-painel:';

  // ---------- banco local (localStorage) ----------
  const lerColecao = (c) => { try { return JSON.parse(localStorage.getItem(CHAVE + c) || '{}'); } catch (e) { return {}; } };
  const gravarColecao = (c, obj) => { localStorage.setItem(CHAVE + c, JSON.stringify(obj)); };
  const separar = (caminho) => { const p = caminho.split('/'); return { colecao: p.slice(0, -1).join('/'), id: p[p.length - 1] }; };
  const novoId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
  const db = {
    collection(c) {
      return {
        async add(dados) { const o = lerColecao(c); const id = novoId(); o[id] = dados; gravarColecao(c, o); mudou(); return { id }; },
        doc(id) { return db.doc(`${c}/${id}`); }
      };
    },
    doc(caminho) {
      const { colecao, id } = separar(caminho);
      return {
        async get() { const o = lerColecao(colecao); return { exists: id in o, data: () => o[id] }; },
        async set(dados) { const o = lerColecao(colecao); o[id] = dados; gravarColecao(colecao, o); mudou(); },
        async update(dados) { const o = lerColecao(colecao); o[id] = Object.assign({}, o[id] || {}, dados); gravarColecao(colecao, o); mudou(); },
        async delete() { const o = lerColecao(colecao); delete o[id]; gravarColecao(colecao, o); mudou(); }
      };
    }
  };
  window.claude = { use: async (nome) => (nome === 'db' ? db : null) };
  window.GSLocal = {
    exportar() {
      const out = {}; Object.values(FONTES).filter((f) => f.colecao).forEach((f) => { out[f.colecao] = lerColecao(f.colecao); });
      return out;
    },
    importar(obj) {
      Object.values(FONTES).filter((f) => f.colecao).forEach((f) => { if (obj && obj[f.colecao]) gravarColecao(f.colecao, obj[f.colecao]); });
      mudou();
    }
  };

  // ---------- estado dos dados ----------
  const brutos = {};   // id -> {status, data}
  const calcs = {};    // id -> {inputs, fn}
  let versao = 0;
  const cache = {};    // id -> {versao, valor}
  let params = Object.assign({}, PARAMS_PADRAO);

  function carregar(id) {
    const f = FONTES[id];
    if (f.colecao) return;
    brutos[id] = { status: 'loading', data: [] };
    fetch(f.arquivo, { cache: 'no-cache' }).then((r) => { if (!r.ok) throw new Error(r.status); return r.text(); })
      .then((t) => {
        const data = f.tipo === 'json' ? JSON.parse(t) : d3.csvParse(t.replace(/\r/g, ''));
        brutos[id] = { status: 'ok', data };
      })
      .catch((e) => { brutos[id] = { status: 'error', data: [], message: String(e) }; })
      .finally(mudou);
  }
  Object.keys(FONTES).forEach(carregar);

  function dadoBruto(id) {
    const f = FONTES[id];
    if (f.colecao) { const o = lerColecao(f.colecao); return { status: 'ok', data: Object.entries(o).map(([k, v]) => Object.assign({ id: k }, v)) }; }
    return brutos[id] || { status: 'missing', data: [] };
  }
  // pagamentos importados na aba Atualizações que ainda não estão em dados/pagamentos.json
  function extras() {
    const base = brutos.pagamentos;
    if (!base || base.status !== 'ok') return null;
    const vistos = new Set(base.data.map((r) => r.id));
    const out = [];
    Object.values(lerColecao('data/gs/importacoes')).forEach((imp) => (imp.pagamentos || []).forEach((p) => { if (!vistos.has(p.id)) { vistos.add(p.id); out.push(p); } }));
    return out;
  }
  const combinados = {};
  function dadoFonte(id) {
    const b = dadoBruto(id);
    if ((id !== 'pagamentos' && id !== 'incorrido') || b.status !== 'ok') return b;
    if (combinados[id] && combinados[id].versao === versao) return combinados[id].valor;
    const ex = extras();
    let valor = b;
    if (ex && ex.length) {
      if (id === 'pagamentos') valor = { status: 'ok', data: ex.map((p) => ({ id: p.id, empresa: p.empresa, gerencial: p.gerencial, linha: p.linha, data: p.data, fornecedor: p.fornecedor, documento: p.documento, historico: p.historico, valor: p.valor, sublinha: p.sublinha || '' })).concat(b.data) };
      else {
        const acc = {};
        ex.filter((p) => p.linha_incorrido).forEach((p) => { const k = [p.empresa, p.grupo, p.linha_incorrido, p.data.slice(0, 7)].join('|'); acc[k] = (acc[k] || 0) + p.valor; });
        valor = { status: 'ok', data: b.data.concat(Object.entries(acc).map(([k, v]) => { const [empresa, grupo, linha, mes] = k.split('|'); return { empresa, grupo, linha, mes, valor: String(Math.round(v * 100) / 100) }; })) };
      }
    } else if (id === 'incorrido' && !ex) valor = { status: brutos.pagamentos ? brutos.pagamentos.status : 'loading', data: [] };
    combinados[id] = { versao, valor };
    return valor;
  }
  function data(id) {
    if (FONTES[id]) return dadoFonte(id);
    const c = calcs[id];
    if (!c) return { status: 'missing', data: [] };
    if (cache[id] && cache[id].versao === versao) return cache[id].valor;
    const ins = c.inputs.map(data);
    let valor;
    const ruim = ins.find((d) => d.status !== 'ok');
    if (ruim) valor = { status: ruim.status === 'error' ? 'error' : 'loading', data: null };
    else {
      try { valor = { status: 'ok', data: c.fn(...ins.map((d) => d.data)) }; }
      catch (e) { console.error('calc', id, e); valor = { status: 'error', data: null, message: String(e) }; }
    }
    cache[id] = { versao, valor };
    return valor;
  }

  // ---------- desenho ----------
  const desenhos = {};  // nome -> fn | {mount, update}
  const montados = new WeakMap();
  const ouvintes = [];
  function oculto(el) { return !!el.closest('[hidden]'); }
  function rodarDesenho(nome) {
    const d = desenhos[nome]; if (!d) return;
    document.querySelectorAll(`[data-draw="${CSS.escape(nome)}"]`).forEach((el) => {
      if (oculto(el)) return;
      try {
        if (typeof d === 'function') d(el);
        else {
          if (!montados.has(el)) { el.replaceChildren(); montados.set(el, d.mount ? d.mount(el) : undefined); }
          if (d.update) d.update(el, montados.get(el));
        }
      } catch (e) { console.error('desenho', nome, e); }
    });
  }
  let agendado = false;
  function renderizar() {
    agendado = false;
    ouvintes.forEach((fn) => { try { fn(); } catch (e) { console.error(e); } });
    Object.keys(desenhos).forEach(rodarDesenho);
  }
  function agendar() { if (!agendado) { agendado = true; requestAnimationFrame(renderizar); } }
  function mudou() { versao += 1; agendar(); }

  window.dash = {
    data,
    calc(id, def) { calcs[id] = { inputs: def.inputs || [], fn: def.fn }; },
    loader() {},
    draw(nome, def) { if (def === undefined) { rodarDesenho(nome); return; } desenhos[nome] = def; agendar(); },
    onData(fn) { ouvintes.push(fn); try { fn(); } catch (e) { console.error(e); } },
    params: () => Object.assign({}, params),
    setParams(p) { params = Object.assign({}, params, p); mudou(); },
    resetParams() { params = Object.assign({}, PARAMS_PADRAO); mudou(); },
    setLink(nome) { history.replaceState(null, '', `#${nome}`); },
    refresh(id) { if (FONTES[id]) carregar(id); },
    colors: ['#008e9a', '#6f6e6e', '#005f67', '#c9c8c8']
  };

  // redesenha ao trocar de aba (atributo hidden) e ao redimensionar
  new MutationObserver((ms) => { if (ms.some((m) => m.target.matches && m.target.matches('[data-gs-page], details'))) agendar(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['hidden', 'open'], subtree: true });
  let t = null; window.addEventListener('resize', () => { clearTimeout(t); t = setTimeout(agendar, 150); });
})();
