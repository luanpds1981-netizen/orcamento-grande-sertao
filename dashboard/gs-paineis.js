(function () {
  const G = window.GS;
  const empresa = () => (dash.params().empresa || '');

  function abrir(id, link) {
    const alvo = document.getElementById(id) ? id : 'equipamentos';
    document.querySelectorAll('[data-gs-page]').forEach((s) => { s.hidden = s.id !== alvo; });
    document.querySelectorAll('.gs-tabs button').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.tab === alvo)));
    document.querySelectorAll('#filtro-empresa').forEach((el) => { el.style.visibility = alvo === 'pesquisa' ? 'hidden' : ''; });
    if (link) dash.setLink(alvo);
  }
  document.querySelectorAll('.gs-tabs button').forEach((b) => b.addEventListener('click', () => abrir(b.dataset.tab, true)));
  const h = (location.hash || '').replace('#', '');
  if (h && document.querySelector(`[data-gs-page]#${CSS.escape(h)}`)) abrir(h, false);
  let antes = null;
  window.addEventListener('beforeprint', () => { if (!antes) antes = Array.from(document.querySelectorAll('[data-gs-page]')).map((s) => s.hidden); document.querySelectorAll('[data-gs-page]').forEach((s) => { s.hidden = false; }); });
  window.addEventListener('afterprint', () => { if (antes) document.querySelectorAll('[data-gs-page]').forEach((s, i) => { s.hidden = antes[i]; }); antes = null; });

  document.querySelectorAll('#filtro-empresa button').forEach((b) => b.addEventListener('click', () => dash.setParams({ empresa: b.dataset.emp })));
  document.querySelectorAll('#form-contrato').forEach((f) => f.addEventListener('submit', (e) => e.preventDefault()));
  dash.onData(() => {
    const emp = empresa();
    document.querySelectorAll('#filtro-empresa button').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.emp === emp)));
  });

  const linhaVazia = (cols, t) => { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = cols; td.textContent = t; td.style.color = 'var(--color-fg-muted)'; tr.append(td); return tr; };
  const nomeComIcone = (nome) => { const nm = document.createElement('span'); nm.className = 'gs-nm'; const tx = document.createElement('span'); tx.textContent = nome; nm.append(G.icone(nome), tx); return nm; };

  function secao(p, grupoNome) {
    const kpiId = `kpis_${p}`, linId = `linhas_${p}`, curId = `curva_${p}`;
    const kpi = () => dash.data(kpiId);
    const kdraw = (name, field, fmt) => dash.draw(`${p}-${name}`, (el) => {
      const d = kpi(); el.classList.toggle('dash-skeleton', d.status === 'loading');
      if (d.status !== 'ok' || !d.data || !d.data[0]) { el.textContent = d.status === 'error' ? 'Erro ao carregar' : '—'; return; }
      const v = d.data[0][field]; const s = G.mark('span', kpiId, field, 0, fmt(v));
      if (field === 'saldo' && v < 0) s.className = 'gs-neg';
      el.replaceChildren(s);
    });
    kdraw('k-orcado', 'orcado', G.mi1); kdraw('k-contratos', 'contratos', G.mi1); kdraw('k-incorrido', 'incorrido', G.mi1);
    kdraw('k-saldo', 'saldo', G.mi1); kdraw('k-pct', 'pct', G.pct); kdraw('k-mes', 'ultimo_mes', G.mesLongo);
    kdraw('lead-pct', 'pct', G.pct); kdraw('lead-saldo', 'saldo', G.mi1); kdraw('lead-mes', 'ultimo_mes', G.mesLongo);
    dash.draw(`${p}-lead-escopo`, (el) => { const emp = empresa(); el.textContent = emp ? `A ${emp}` : 'O consolidado das três empresas'; });
    dash.draw(`${p}-lead-linha`, (el) => {
      const d = dash.data(linId); el.classList.toggle('dash-skeleton', d.status === 'loading');
      if (d.status !== 'ok' || !d.data || !d.data.length) { el.textContent = '—'; return; }
      const top = d.data.reduce((a, b) => (b.saldo > a.saldo ? b : a));
      el.replaceChildren(G.mark('span', linId, 'linha', `linha=${G.enc(top.linha)}`, top.linha));
    });
    dash.draw(`${p}-linhas`, (el) => {
      const d = dash.data(linId);
      if (d.status !== 'ok' || !d.data) { el.replaceChildren(linhaVazia(7, d.status === 'error' ? 'Não foi possível carregar as linhas do orçamento.' : 'Carregando…')); return; }
      if (!d.data.length) { el.replaceChildren(linhaVazia(7, 'Sem linhas para esta empresa.')); return; }
      el.replaceChildren(...d.data.map((r) => {
        const tr = document.createElement('tr'); tr.dataset.key = G.enc(r.linha);
        const tn = document.createElement('td'); tn.append(nomeComIcone(r.linha)); tr.append(tn);
        [G.mi2(r.orcado), r.contratos ? G.mi2(r.contratos) : '—', G.mi2(r.incorrido), G.mi2(r.saldo), G.pct(r.pct)].forEach((c, i) => {
          const td = document.createElement('td'); td.textContent = c; if ((i === 3 && r.saldo < 0) || (i === 4 && r.pct > 100)) td.className = 'gs-neg'; tr.append(td);
        });
        const td = document.createElement('td'); const bar = document.createElement('span'); bar.className = 'gs-bar';
        const fill = document.createElement('i'); fill.style.width = `${Math.min(100, Math.max(0, r.pct))}%`; if (r.pct > 100) fill.className = 'over';
        bar.append(fill); td.append(bar); tr.append(td);
        return tr;
      }));
    });
    dash.draw(`${p}-total`, (el) => {
      const d = kpi();
      if (d.status !== 'ok' || !d.data || !d.data[0]) { el.replaceChildren(); return; }
      const t = d.data[0]; const tr = document.createElement('tr');
      const td0 = document.createElement('td'); td0.textContent = 'Total'; tr.append(td0);
      [['orcado', `${G.mi2(t.orcado)} mi`], ['contratos', t.contratos ? `${G.mi2(t.contratos)} mi` : '—'], ['incorrido', `${G.mi2(t.incorrido)} mi`], ['saldo', `${G.mi2(t.saldo)} mi`], ['pct', G.pct(t.pct)]].forEach(([f, txt]) => {
        const td = document.createElement('td'); td.append(G.mark('span', kpiId, f, 0, txt)); tr.append(td);
      });
      tr.append(document.createElement('td'));
      el.replaceChildren(tr);
    });

    dash.draw(`${p}-curva`, (el) => {
      const d = dash.data(curId);
      el.classList.toggle('dash-skeleton', d.status === 'loading');
      if (d.status !== 'ok' || !d.data || !d.data.length) { el.textContent = d.status === 'error' ? 'Não foi possível montar a curva.' : '—'; return; }
      el.replaceChildren();
      const rows = d.data;
      const W = Math.max(300, el.clientWidth), H = 360, mt = 34, mb = 30;
      const COR = { om: '#c9c8c8', im: '#008e9a', oa: '#6f6e6e', ia: '#005f67' };
      const maxMes = d3.max(rows, (r) => Math.max(r.orcado_mes || 0, r.incorrido_mes || 0)) || 1;
      const maxAc = d3.max(rows, (r) => Math.max(r.orcado_acum || 0, r.incorrido_acum || 0)) || 1;
      const yM = d3.scaleLinear().domain([0, maxMes]).nice().range([H - mb, mt]);
      const yA = d3.scaleLinear().domain([0, maxAc]).nice().range([H - mb, mt]);
      const dv = (mx) => (mx >= 5e6 ? 1e6 : 1e3), un = (mx) => (mx >= 5e6 ? 'mi' : 'mil');
      const dM = dv(yM.domain()[1]), dA = dv(yA.domain()[1]);
      const svg = d3.select(el).append('svg').attr('width', W).attr('height', H).attr('role', 'img')
        .attr('aria-label', `${grupoNome}: orçado e incorrido por mês (barras) e acumulados (linhas)`);
      const tM = yM.ticks(5), tA = yA.ticks(5);
      const gl = svg.append('g'), gr = svg.append('g');
      tM.forEach((t) => gl.append('text').attr('y', yM(t)).attr('dy', '0.32em').text(G.nf0.format(t / dM)));
      tA.forEach((t) => gr.append('text').attr('y', yA(t)).attr('dy', '0.32em').text(G.nf0.format(t / dA)));
      let ml = 0, mr = 0;
      gl.selectAll('text').each(function () { ml = Math.max(ml, this.getComputedTextLength()); });
      gr.selectAll('text').each(function () { mr = Math.max(mr, this.getComputedTextLength()); });
      ml = Math.max(Math.ceil(ml) + 10, 44); mr = Math.max(Math.ceil(mr) + 10, 44);
      gl.selectAll('text').attr('x', ml - 8).attr('text-anchor', 'end');
      gr.selectAll('text').attr('x', W - mr + 8).attr('text-anchor', 'start');
      svg.append('text').attr('x', 0).attr('y', 12).text(`Mensal (R$ ${un(yM.domain()[1])})`);
      svg.append('text').attr('x', W).attr('y', 12).attr('text-anchor', 'end').text(`Acumulado (R$ ${un(yA.domain()[1])})`);
      tM.forEach((t) => svg.append('line').attr('x1', ml).attr('x2', W - mr).attr('y1', yM(t)).attr('y2', yM(t)).style('stroke', t === 0 ? 'var(--cds-chart-axis)' : 'var(--cds-chart-grid)'));
      const x = d3.scaleBand().domain(rows.map((r) => r.mes)).range([ml, W - mr]).paddingInner(0.15);
      const cx = (k) => x(k) + x.bandwidth() / 2;
      rows.forEach((r, idx) => {
        if (r.mes.endsWith('-01') && idx > 0) svg.append('line').attr('x1', x(r.mes) - 1).attr('x2', x(r.mes) - 1).attr('y1', mt).attr('y2', H - mb).style('stroke', 'var(--cds-chart-grid)');
        if (r.mes.endsWith('-01') || idx === 0) svg.append('text').attr('x', x(r.mes)).attr('y', H - 10).attr('text-anchor', 'start').text(r.mes.endsWith('-01') ? r.mes.slice(0, 4) : G.mesCurto(r.mes));
      });
      const bw = x.bandwidth() / 2;
      rows.forEach((r) => {
        if (r.orcado_mes > 0) svg.append('rect').attr('x', x(r.mes)).attr('width', Math.max(1, bw)).attr('y', yM(r.orcado_mes)).attr('height', yM(0) - yM(r.orcado_mes)).style('fill', COR.om);
        if (r.incorrido_mes != null && r.incorrido_mes > 0) svg.append('rect').attr('x', x(r.mes) + bw).attr('width', Math.max(1, bw)).attr('y', yM(r.incorrido_mes)).attr('height', yM(0) - yM(r.incorrido_mes)).style('fill', COR.im);
      });
      const lin = (k) => d3.line().defined((r) => r[k] != null).x((r) => cx(r.mes)).y((r) => yA(r[k]));
      svg.append('path').datum(rows).attr('fill', 'none').style('stroke', COR.oa).attr('stroke-width', 2.2).style('stroke-dasharray', '6 4').attr('d', lin('orcado_acum'));
      svg.append('path').datum(rows).attr('fill', 'none').style('stroke', COR.ia).attr('stroke-width', 2.8).attr('d', lin('incorrido_acum'));
      const ultimo = rows.filter((r) => r.incorrido_acum != null).pop();
      if (ultimo) {
        const ux = x(ultimo.mes) + x.bandwidth();
        svg.append('line').attr('x1', ux).attr('x2', ux).attr('y1', mt - 8).attr('y2', H - mb).style('stroke', 'var(--cds-chart-reference)').style('stroke-dasharray', '3 3');
        const lab = svg.append('text').attr('x', ux + 4).attr('y', mt - 12).text(`Incorrido até ${G.mesCurto(ultimo.mes)}`);
        if (ux + 4 + lab.node().getComputedTextLength() > W - mr) lab.attr('x', ux - 4).attr('text-anchor', 'end');
        svg.append('circle').attr('cx', cx(ultimo.mes)).attr('cy', yA(ultimo.incorrido_acum)).attr('r', 4).style('fill', COR.ia);
      }
      const guide = svg.append('line').attr('y1', mt).attr('y2', H - mb).style('stroke', 'var(--cds-chart-axis)').style('opacity', 0);
      const tip = document.createElement('div'); tip.className = 'gs-tip'; tip.hidden = true; el.append(tip);
      const linha = (rot, v) => { const dvv = document.createElement('div'); const a = document.createElement('span'); a.textContent = rot; const b = document.createElement('span'); b.textContent = v; dvv.append(a, b); return dvv; };
      const move = (ev) => {
        const [px] = d3.pointer(ev, svg.node());
        const i = Math.max(0, Math.min(rows.length - 1, Math.floor((px - ml) / ((W - mr - ml) / rows.length))));
        const r = rows[i]; guide.attr('x1', cx(r.mes)).attr('x2', cx(r.mes)).style('opacity', 1);
        const b = document.createElement('b'); b.textContent = G.mesLongo(r.mes);
        const f = (v) => (v == null ? '—' : `${G.mi2(v)} mi`);
        const desvio = r.incorrido_acum == null ? null : r.incorrido_acum - r.orcado_acum;
        tip.replaceChildren(b, linha('Orçado no mês', f(r.orcado_mes)), linha('Incorrido no mês', f(r.incorrido_mes)), linha('Orçado acumulado', f(r.orcado_acum)), linha('Incorrido acumulado', f(r.incorrido_acum)), linha('Desvio acumulado', f(desvio)));
        tip.hidden = false;
        const tw = tip.offsetWidth; let left = cx(r.mes) + 14; if (left + tw > W) left = cx(r.mes) - tw - 14;
        tip.style.left = `${Math.max(0, left)}px`; tip.style.top = `${mt}px`;
      };
      svg.append('rect').attr('x', ml).attr('y', mt).attr('width', W - mr - ml).attr('height', H - mb - mt).attr('fill', 'transparent')
        .on('pointermove', move).on('pointerdown', move)
        .on('pointerleave', () => { tip.hidden = true; guide.style('opacity', 0); });
    });

    dash.draw(`${p}-meses`, (el) => {
      const d = dash.data(curId);
      if (d.status !== 'ok' || !d.data) { el.replaceChildren(linhaVazia(6, d.status === 'error' ? 'Erro ao carregar.' : 'Carregando…')); return; }
      el.replaceChildren(...d.data.map((r) => {
        const tr = document.createElement('tr'); tr.dataset.key = G.enc(r.mes);
        const f = (v) => (v == null ? '—' : G.mi2(v));
        const desvio = r.incorrido_acum == null ? null : r.incorrido_acum - r.orcado_acum;
        [G.mesLongo(r.mes), f(r.orcado_mes), f(r.incorrido_mes), f(r.orcado_acum), f(r.incorrido_acum), f(desvio)].forEach((t, i) => {
          const td = document.createElement('td'); td.textContent = t; if (i === 5 && desvio != null && desvio > 0.005) td.className = 'gs-neg'; tr.append(td);
        });
        return tr;
      }));
    });
  }
  secao('eq', 'Equipamentos e serviços');
  secao('ep', 'Engenharia do proprietário');

  const bidT = () => dash.data('bid_total');
  const bdraw = (name, field, fmt) => dash.draw(name, (el) => {
    const d = bidT(); el.classList.toggle('dash-skeleton', d.status === 'loading');
    if (d.status !== 'ok' || !d.data || !d.data[0]) { el.textContent = d.status === 'error' ? 'Erro ao carregar' : '—'; return; }
    const v = d.data[0][field]; const s = G.mark('span', 'bid_total', field, 0, fmt(v));
    if (field === 'saldo_bid') s.className = v < 0 ? 'gs-neg' : 'gs-pos';
    el.replaceChildren(s);
  });
  bdraw('bid-k-bid', 'bid', G.mi1); bdraw('bid-k-orcado', 'orcado', G.mi1); bdraw('bid-k-saldo', 'saldo_bid', G.mi1); bdraw('bid-k-pct', 'pct_bid', G.pct);
  dash.draw('bid-lotes', (el) => { const d = bidT(); if (d.status !== 'ok' || !d.data || !d.data[0]) { el.textContent = '—'; return; } el.textContent = d.data[0].lotes; });
  dash.draw('bid-linhas', (el) => {
    const d = dash.data('bid_eq');
    if (d.status !== 'ok' || !d.data) { el.replaceChildren(linhaVazia(7, d.status === 'error' ? 'Não foi possível carregar o BID.' : 'Carregando…')); return; }
    el.replaceChildren(...d.data.map((r) => {
      const tr = document.createElement('tr'); tr.dataset.key = G.enc(r.linha);
      const tn = document.createElement('td'); tn.append(nomeComIcone(r.linha)); tr.append(tn);
      [G.mi2(r.bid), G.mi2(r.orcado), G.mi2(r.saldo_bid), G.mi2(r.incorrido), G.pct(r.pct_bid)].forEach((c, i) => {
        const td = document.createElement('td'); td.textContent = c;
        if (i === 2) td.className = r.saldo_bid < 0 ? 'gs-neg' : 'gs-pos';
        tr.append(td);
      });
      const ts = document.createElement('td'); const chip = document.createElement('span');
      chip.className = r.bid === 0 ? 'gs-chip' : (r.saldo_bid < 0 ? 'gs-chip bad' : 'gs-chip ok');
      chip.textContent = r.bid === 0 ? 'Sem BID' : (r.saldo_bid < 0 ? 'Acima do BID' : 'Dentro do BID');
      ts.append(chip); tr.append(ts);
      return tr;
    }));
  });
  dash.draw('bid-total', (el) => {
    const d = bidT();
    if (d.status !== 'ok' || !d.data || !d.data[0]) { el.replaceChildren(); return; }
    const t = d.data[0]; const tr = document.createElement('tr');
    const td0 = document.createElement('td'); td0.textContent = 'Total'; tr.append(td0);
    [['bid', `${G.mi2(t.bid)} mi`], ['orcado', `${G.mi2(t.orcado)} mi`], ['saldo_bid', `${G.mi2(t.saldo_bid)} mi`], ['incorrido', `${G.mi2(t.incorrido)} mi`], ['pct_bid', G.pct(t.pct_bid)]].forEach(([f, txt]) => {
      const td = document.createElement('td'); const s = G.mark('span', 'bid_total', f, 0, txt); if (f === 'saldo_bid') s.className = t.saldo_bid < 0 ? 'gs-neg' : 'gs-pos'; td.append(s); tr.append(td);
    });
    tr.append(document.createElement('td'));
    el.replaceChildren(tr);
  });

  dash.draw('marcos', {
    mount(el) {
      const rowsBox = document.createElement('div');
      const addRow = () => {
        const row = document.createElement('div'); row.className = 'gs-mrow';
        const a = document.createElement('input'); a.type = 'text'; a.placeholder = 'Assinatura, entrega, comissionamento…'; a.setAttribute('aria-label', 'Descrição do marco');
        const b = document.createElement('input'); b.type = 'month'; b.setAttribute('aria-label', 'Mês previsto');
        const c = document.createElement('input'); c.type = 'number'; c.step = '0.01'; c.min = '0'; c.placeholder = 'Valor (R$)'; c.setAttribute('aria-label', 'Valor do marco em R$');
        const x = document.createElement('button'); x.type = 'button'; x.className = 'gs-btn'; x.textContent = 'Remover';
        x.addEventListener('click', () => { row.remove(); if (!rowsBox.children.length) addRow(); });
        row.append(a, b, c, x); rowsBox.append(row);
      };
      addRow();
      const acts = document.createElement('div'); acts.className = 'gs-acts';
      const add = document.createElement('button'); add.type = 'button'; add.className = 'gs-btn'; add.textContent = 'Adicionar marco';
      add.addEventListener('click', addRow);
      const save = document.createElement('button'); save.type = 'button'; save.className = 'gs-btn gs-btn-p'; save.textContent = 'Salvar contrato';
      const msg = document.createElement('p'); msg.className = 'gs-msg'; msg.setAttribute('role', 'status');
      const say = (t, cls) => { msg.textContent = t; msg.className = `gs-msg ${cls || ''}`; };
      save.addEventListener('click', async () => {
        const f = document.querySelector('#form-contrato'); if (!f) return;
        const fornecedor = f.elements.fornecedor.value.trim();
        const valor = Math.round(parseFloat(f.elements.valor.value) * 100) / 100;
        const marcos = Array.from(rowsBox.querySelectorAll('.gs-mrow')).map((r) => {
          const i = r.querySelectorAll('input');
          return { descricao: i[0].value.trim(), mes: i[1].value, valor: Math.round(parseFloat(i[2].value) * 100) / 100 };
        }).filter((m) => m.mes || m.valor || m.descricao);
        if (!fornecedor) return say('Informe o fornecedor ou objeto do contrato.', 'err');
        if (!(valor > 0)) return say('Informe o valor total do contrato.', 'err');
        if (!marcos.length) return say('Inclua pelo menos um marco de pagamento.', 'err');
        if (marcos.some((m) => !/^\d{4}-\d{2}$/.test(m.mes) || !(m.valor > 0))) return say('Cada marco precisa de mês previsto e valor.', 'err');
        const soma = Math.round(marcos.reduce((s, m) => s + m.valor, 0) * 100) / 100;
        if (Math.abs(soma - valor) > 1) return say(`A soma dos marcos (${G.reais(soma)}) precisa bater com o valor total (${G.reais(valor)}).`, 'err');
        save.disabled = true; say('Salvando…');
        try {
          const db = await claude.use('db'); if (!db) throw new Error('sem db');
          const linha = f.elements.linha.value;
          await db.collection('data/gs/contratos').add({ fornecedor, empresa: f.elements.empresa.value, grupo: G.grupoDe(linha), linha, valor, marcos, criado_em: new Date().toISOString() });
          f.elements.fornecedor.value = ''; f.elements.valor.value = '';
          rowsBox.replaceChildren(); addRow();
          say('Contrato salvo. O orçado total já inclui o valor.', 'ok');
        } catch (e) {
          say('O contrato não foi salvo. Só quem pode editar o painel cadastra contratos.', 'err');
        } finally { save.disabled = false; }
      });
      acts.append(add, save, msg);
      el.replaceChildren(rowsBox, acts);
      return {};
    },
    update() {}
  });

  dash.draw('contratos-lista', (el) => {
    const d = dash.data('contratos'); const emp = empresa();
    if (d.status === 'loading') { el.replaceChildren(linhaVazia(6, 'Carregando…')); return; }
    if (d.status !== 'ok') { el.replaceChildren(linhaVazia(6, 'Não foi possível carregar os contratos.')); return; }
    const rows = (d.data || []).filter((c) => !emp || c.empresa === emp);
    if (!rows.length) { el.replaceChildren(linhaVazia(6, emp ? `Nenhum contrato novo da ${emp}. Preencha o formulário acima para incluir o primeiro.` : 'Nenhum contrato novo cadastrado. Preencha o formulário acima para incluir o primeiro.')); return; }
    el.replaceChildren(...rows.map((c) => {
      const tr = document.createElement('tr'); tr.dataset.key = G.enc(c.id);
      const t0 = document.createElement('td'); t0.textContent = c.fornecedor == null ? '' : String(c.fornecedor); tr.append(t0);
      const t1 = document.createElement('td'); t1.textContent = c.empresa == null ? '' : String(c.empresa); tr.append(t1);
      const t2 = document.createElement('td'); t2.append(nomeComIcone(c.linha == null ? '' : String(c.linha))); t2.style.textAlign = 'left'; tr.append(t2);
      const t3 = document.createElement('td'); t3.textContent = G.mi2(G.num(c.valor)); tr.append(t3);
      const tm = document.createElement('td'); tm.style.whiteSpace = 'normal'; tm.style.textAlign = 'left';
      tm.textContent = G.marcosDe(c).map((m) => `${G.mesCurto(m.mes)} ${G.mi2(G.num(m.valor))}${m.descricao ? ` (${m.descricao})` : ''}`).join(' · ');
      tr.append(tm);
      const ta = document.createElement('td'); const del = document.createElement('button'); del.type = 'button'; del.className = 'gs-btn'; del.textContent = 'Excluir';
      let armado = false;
      del.addEventListener('click', async () => {
        if (!armado) { armado = true; del.textContent = 'Confirmar exclusão'; return; }
        del.disabled = true;
        try { const db = await claude.use('db'); if (!db) throw new Error('sem db'); await db.doc(`data/gs/contratos/${c.id}`).delete(); }
        catch (e) { del.disabled = false; armado = false; del.textContent = 'Não excluído'; }
      });
      ta.append(del); tr.append(ta);
      return tr;
    }));
  });
})();
