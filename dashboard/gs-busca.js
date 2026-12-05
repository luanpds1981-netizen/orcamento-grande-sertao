window.GSB = (function () {
  const sa = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const nf2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const dataBr = (d) => (d && d.length >= 10) ? `${d.slice(8, 10)}/${d.slice(5, 7)}/${d.slice(0, 4)}` : '';
  const CAMPOS = ['b_fornecedor', 'b_linha', 'b_sublinha', 'b_valor', 'b_de', 'b_ate', 'b_empresa'];
  function aplicar(pagamentos, realocacoes) {
    const ov = {}; (realocacoes || []).forEach((r) => { if (r && r.id && r.sublinha) ov[r.id] = r.sublinha; });
    return (pagamentos || []).map((r) => {
      const auto = r.sublinha || '';
      const sub = r.linha === 'Equipamentos AT' ? (ov[r.id] || auto) : '';
      return { id: r.id, empresa: r.empresa, gerencial: r.gerencial, linha: r.linha, sublinha: sub, sublinha_auto: auto, ajustado: !!(ov[r.id] && ov[r.id] !== auto), documento: r.documento, fornecedor: r.fornecedor, historico: r.historico, data: r.data, valor: Number(r.valor) || 0 };
    });
  }
  function filtrar(rows, p) {
    const forn = sa(p.b_fornecedor), linha = p.b_linha || '', sub = p.b_sublinha || '', emp = p.b_empresa || '', de = p.b_de || '', ate = p.b_ate || '';
    const val = sa(p.b_valor).replace(/r\$/g, '').replace(/\s/g, '');
    return rows.filter((r) => {
      if (emp && r.empresa !== emp) return false;
      if (linha && r.linha !== linha) return false;
      if (sub && r.sublinha !== sub) return false;
      if (de && r.data < de) return false;
      if (ate && r.data > ate) return false;
      if (forn && !sa(r.fornecedor).includes(forn)) return false;
      if (val) {
        const v = r.valor;
        const alvo = [nf2.format(v), nf2.format(v).replace(/\./g, ''), String(v), String(v).replace('.', ',')];
        if (!alvo.some((t) => t.includes(val))) return false;
      }
      return true;
    });
  }
  function porSublinha(rows, ordem) {
    const m = new Map();
    rows.filter((r) => r.linha === 'Equipamentos AT').forEach((r) => { const a = m.get(r.sublinha) || { sublinha: r.sublinha, qtd: 0, valor: 0 }; a.qtd += 1; a.valor += r.valor; m.set(r.sublinha, a); });
    const tot = Array.from(m.values()).reduce((s, a) => s + a.valor, 0);
    return ordem.filter((k) => m.has(k)).map((k) => { const a = m.get(k); return { sublinha: k, qtd: a.qtd, valor: Math.round(a.valor * 100) / 100, pct: tot ? Math.round(a.valor / tot * 1000) / 10 : 0 }; });
  }
  return { nf2, dataBr, CAMPOS, aplicar, filtrar, porSublinha };
})();

dash.calc('pagamentos_busca', {
  inputs: ['pagamentos', 'realocacoes'],
  title: 'Pagamentos encontrados',
  description: 'Pagamentos que atendem aos filtros (fornecedor, linha, sublinha, valor, período e empresa). Em Equipamentos AT, a sublinha vem da classificação automática ou da realocação salva no painel.',
  fn: (pagamentos, realocacoes) => window.GSB.filtrar(window.GSB.aplicar(pagamentos, realocacoes), dash.params())
});
dash.calc('busca_resumo', {
  inputs: ['pagamentos_busca'],
  title: 'Resumo da pesquisa',
  description: 'Quantidade, total pago e período (primeiro e último pagamento) dos pagamentos encontrados.',
  fn: (pagamentos_busca) => {
    const rows = pagamentos_busca || [];
    const datas = rows.map((r) => r.data).sort();
    return [{ qtd: rows.length, valor: Math.round(rows.reduce((s, r) => s + (Number(r.valor) || 0), 0) * 100) / 100, primeiro: datas[0] || '', ultimo: datas[datas.length - 1] || '' }];
  }
});
dash.calc('busca_sublinhas', {
  inputs: ['pagamentos_busca'],
  title: 'Equipamentos AT por sublinha',
  description: 'Quantidade, total e participação de cada sublinha entre os pagamentos de Equipamentos AT encontrados.',
  fn: (pagamentos_busca) => window.GSB.porSublinha(pagamentos_busca || [], window.GS.SUBLINHAS_AT)
});

(function () {
  const G = window.GS, B = window.GSB;
  const form = () => document.getElementById('form-busca');
  let timer = null, aviso = '';
  const ler = (f) => {
    const out = {};
    B.CAMPOS.forEach((k) => {
      const el = f.elements[k]; if (!el) return;
      if (el.type === 'date') { out[k] = (el.value && el.validity.valid) ? el.value : ''; } else out[k] = el.value.trim();
    });
    return out;
  };
  const preencher = () => {
    const f = form(); if (!f) return; const p = dash.params();
    B.CAMPOS.forEach((k) => { const el = f.elements[k]; if (el && document.activeElement !== el) el.value = p[k] || ''; });
  };
  document.querySelectorAll('#form-busca').forEach((f) => {
    f.addEventListener('submit', (e) => e.preventDefault());
    f.addEventListener('input', (e) => {
      if (e.target && e.target.type === 'date') return;
      clearTimeout(timer); timer = setTimeout(() => dash.setParams(ler(f)), 300);
    });
    f.addEventListener('change', () => { clearTimeout(timer); dash.setParams(ler(f)); });
    f.querySelectorAll('input[type="date"]').forEach((d) => d.addEventListener('blur', preencher));
  });
  document.querySelectorAll('#busca-limpar').forEach((b) => b.addEventListener('click', () => {
    const vazio = {}; B.CAMPOS.forEach((k) => { vazio[k] = ''; });
    const f = form(); if (f) B.CAMPOS.forEach((k) => { if (f.elements[k]) f.elements[k].value = ''; });
    dash.setParams(vazio);
  }));
  preencher();
  dash.onData(preencher);

  const resumo = (name, field, fmt) => dash.draw(name, (el) => {
    const d = dash.data('busca_resumo'); el.classList.toggle('dash-skeleton', d.status === 'loading');
    if (d.status !== 'ok' || !d.data || !d.data[0]) { el.textContent = d.status === 'error' ? 'Erro ao carregar' : '—'; return; }
    el.replaceChildren(G.mark('span', 'busca_resumo', field, 0, fmt(d.data[0][field])));
  });
  resumo('busca-qtd', 'qtd', (v) => G.nf0.format(v));
  resumo('busca-total', 'valor', (v) => `R$ ${B.nf2.format(v)}`);
  dash.draw('busca-periodo', (el) => {
    const d = dash.data('busca_resumo'); el.classList.toggle('dash-skeleton', d.status === 'loading');
    if (d.status !== 'ok' || !d.data || !d.data[0] || !d.data[0].primeiro) { el.textContent = '—'; return; }
    const r = d.data[0];
    el.replaceChildren(G.mark('span', 'busca_resumo', 'primeiro', 0, B.dataBr(r.primeiro)), document.createTextNode(' a '), G.mark('span', 'busca_resumo', 'ultimo', 0, B.dataBr(r.ultimo)));
  });

  dash.draw('busca-sublinhas', (el) => {
    const d = dash.data('busca_sublinhas');
    if (d.status !== 'ok' || !d.data) { el.replaceChildren(); return; }
    if (!d.data.length) { const p = document.createElement('p'); p.className = 'gs-note'; p.textContent = 'Nenhum pagamento de Equipamentos AT entre os encontrados.'; el.replaceChildren(p); return; }
    el.replaceChildren(...d.data.map((r) => {
      const c = document.createElement('div'); c.className = 'gs-subcard'; c.dataset.key = G.enc(r.sublinha);
      const top = document.createElement('div'); top.className = 'gs-nm'; const nm = document.createElement('span'); nm.className = 'gs-subnm';
      nm.append(G.mark('span', 'busca_sublinhas', 'sublinha', `sublinha=${G.enc(r.sublinha)}`, r.sublinha)); top.append(G.icone(r.sublinha, true), nm);
      const v = document.createElement('p'); v.className = 'gs-subv'; v.append(G.mark('span', 'busca_sublinhas', 'valor', `sublinha=${G.enc(r.sublinha)}`, `R$ ${G.mi2(r.valor)} mi`));
      const q = document.createElement('p'); q.className = 'gs-ks';
      q.append(G.mark('span', 'busca_sublinhas', 'qtd', `sublinha=${G.enc(r.sublinha)}`, G.nf0.format(r.qtd)), document.createTextNode(' pagamentos · '), G.mark('span', 'busca_sublinhas', 'pct', `sublinha=${G.enc(r.sublinha)}`, G.pct(r.pct)));
      const bar = document.createElement('span'); bar.className = 'gs-bar gs-bar-full'; const fill = document.createElement('i'); fill.style.width = `${Math.min(100, r.pct)}%`; bar.append(fill);
      c.append(top, v, q, bar); return c;
    }));
  });

  const vazio = (t) => { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = 8; td.textContent = t; td.style.color = 'var(--color-fg-muted)'; tr.append(td); return tr; };
  async function realocar(r, sel) {
    const nova = sel.value;
    sel.disabled = true;
    try {
      const db = await claude.use('db'); if (!db) throw new Error('sem db');
      const doc = db.doc(`data/gs/realocacoes/${r.id}`);
      if (nova === r.sublinha_auto) await doc.delete();
      else await doc.set({ sublinha: nova, original: r.sublinha_auto, empresa: r.empresa, documento: r.documento, valor: r.valor, em: new Date().toISOString() });
      aviso = '';
    } catch (e) {
      sel.value = r.sublinha;
      aviso = 'A realocação não foi salva. Só quem pode editar o painel realoca pagamentos.';
    } finally { sel.disabled = false; dash.draw('busca-aviso'); }
  }
  dash.draw('busca-aviso', (el) => { el.textContent = aviso; el.hidden = !aviso; });

  dash.draw('busca-linhas', (el) => {
    const d = dash.data('pagamentos_busca');
    if (d.status !== 'ok' || !d.data) { el.replaceChildren(vazio(d.status === 'error' ? 'Não foi possível carregar os pagamentos.' : 'Carregando…')); return; }
    if (!d.data.length) { el.replaceChildren(vazio('Nenhum pagamento encontrado com esses filtros.')); return; }
    const frag = document.createDocumentFragment();
    d.data.forEach((r) => {
      const tr = document.createElement('tr'); tr.dataset.key = G.enc(r.id);
      const cel = (t, larga) => { const td = document.createElement('td'); td.textContent = t; if (larga) td.className = 'gs-wrap'; return td; };
      const ts = document.createElement('td'); ts.className = 'gs-subcol';
      if (r.linha === 'Equipamentos AT') {
        const sel = document.createElement('select'); sel.className = r.ajustado ? 'gs-subsel ajustado' : 'gs-subsel'; sel.setAttribute('aria-label', 'Sublinha do pagamento');
        G.SUBLINHAS_AT.forEach((s) => sel.append(new Option(s, s)));
        sel.value = r.sublinha;
        sel.addEventListener('change', () => realocar(r, sel));
        ts.append(sel);
        if (r.ajustado) { const tag = document.createElement('span'); tag.className = 'gs-tag'; tag.textContent = 'realocado'; ts.append(tag); }
      } else ts.textContent = '—';
      tr.append(cel(r.empresa), cel(r.gerencial, true), ts, cel(r.documento), cel(r.fornecedor, true), cel(r.historico, true), cel(B.dataBr(r.data)), cel(B.nf2.format(r.valor)));
      frag.append(tr);
    });
    el.replaceChildren(frag);
  });
  dash.draw('busca-rodape', (el) => {
    const d = dash.data('busca_resumo');
    if (d.status !== 'ok' || !d.data || !d.data[0] || !d.data[0].qtd) { el.replaceChildren(); return; }
    const tr = document.createElement('tr');
    const t0 = document.createElement('td'); t0.colSpan = 7; t0.textContent = 'Total';
    const t1 = document.createElement('td'); t1.append(G.mark('span', 'busca_resumo', 'valor', 0, `R$ ${B.nf2.format(d.data[0].valor)}`));
    tr.append(t0, t1); el.replaceChildren(tr);
  });
})();
