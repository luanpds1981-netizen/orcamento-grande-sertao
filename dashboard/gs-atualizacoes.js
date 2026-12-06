/* Aba Atualizações: redução de orçamento, importação de pagamentos, exportação do previsto e histórico. */
window.GSA = (function () {
  const sa = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const limpa = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
  const EQ = 'Equipamentos e serviços', EP = 'Engenharia do proprietário';
  // mesma regra de scripts/extrair_pagamentos.py
  function classificar(gerencial, fornecedor, historico) {
    const g = sa(gerencial);
    if (g.startsWith('engenharia do propriet')) {
      const f = sa(fornecedor), h = sa(historico);
      let sub = '';
      if (f.includes('lmeng')) sub = h.includes('gest') ? 'Lmeng - GD' : 'Lmeng - SE';
      else if (f.includes('fauke')) sub = /\btaf\b/.test(h) ? 'TAF Equipamento' : 'Fauke';
      else if (h.includes('comission')) sub = 'Comissionamento';
      return { grupo: EP, linha: 'Engenharia do proprietário', linha_incorrido: sub };
    }
    const pares = [['se_equipamentos at', 'Equipamentos AT'], ['se_spcs', 'SPCS e Telecom'], ['se_equipamentos internos', 'Materiais'], ['se_reator', 'Reator e transformador'], ['se reator', 'Reator e transformador'], ['se transformador', 'Reator e transformador'], ['se_compensador', 'Compensador síncrono']];
    for (const [p, l] of pares) if (g.startsWith(p)) return { grupo: EQ, linha: l, linha_incorrido: l };
    if (g.startsWith('se_projeto basico') || g.startsWith('se_projeto executivo') || g.startsWith('se_estudos eletricos')) return { grupo: EQ, linha: 'Serviços', linha_incorrido: 'Serviços' };
    return null;
  }
  // mesma regra de scripts/classificar_sublinhas.py (o ajuste por contrato é feito depois, com todos os pagamentos)
  function sublinhaAT(fornecedor, historico) {
    const h = sa(historico), f = sa(fornecedor);
    if (h.includes('difal') || f.includes('difal')) return 'ICMS Difal';
    if (/^(iss|irrf|csll|pis|cofins|inss|pcc)\b/.test(f) || h.includes('retido')) return 'Impostos retidos';
    if (/para[\s-]?raio/.test(h)) return 'Para-raios';
    if (h.includes('disjunt')) return 'Disjuntor';
    if (h.includes('seccion') || /\bchave/.test(h)) return 'Chave seccionadora';
    if (h.includes('reator') || h.includes('bobina') || h.includes('bb e rn')) return 'Reator de neutro / bobinas';
    if (h.includes('transformador') || /\b(tc|tp|tpc|tcp)\b/.test(h) || h.includes('capacitivo')) return 'Transformador (TC/TP)';
    if (f.includes('te connectivity')) return 'Para-raios';
    if (f.includes('balteau') || f.includes('pfiffner')) return 'Transformador (TC/TP)';
    if (f.includes('weg') || f.includes('sieyuan')) return 'Chave seccionadora';
    return 'Outros / a classificar';
  }
  async function sha1(t) {
    const b = await crypto.subtle.digest('SHA-1', new TextEncoder().encode(t));
    return Array.from(new Uint8Array(b)).map((x) => x.toString(16).padStart(2, '0')).join('');
  }
  const dataIso = (v) => {
    if (v instanceof Date && !isNaN(v)) { const d = new Date(v.getTime() + 12 * 3600e3); return d.toISOString().slice(0, 10); }
    const m = String(v || '').trim().match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})/); if (m) return `${m[3]}-${m[2].padStart(2, '0')}-${m[1].padStart(2, '0')}`;
    const m2 = String(v || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m2 ? m2[0] : '';
  };
  const numero = (v) => { if (typeof v === 'number') return v; const s = String(v ?? '').replace(/[R$\s]/g, ''); const n = parseFloat(s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : s); return Number.isFinite(n) ? n : NaN; };
  let xlsxCarregando = null;
  function xlsx() {
    if (window.XLSX) return Promise.resolve(window.XLSX);
    if (!xlsxCarregando) xlsxCarregando = new Promise((ok, falha) => { const s = document.createElement('script'); s.src = 'https://cdn.jsdelivr.net/npm/xlsx@0.18.5/dist/xlsx.full.min.js'; s.onload = () => ok(window.XLSX); s.onerror = () => falha(new Error('Não foi possível carregar o leitor de Excel.')); document.head.append(s); });
    return xlsxCarregando;
  }
  async function lerPlanilha(arquivo, empresa) {
    const X = await xlsx();
    const wb = X.read(await arquivo.arrayBuffer(), { type: 'array', cellDates: true });
    const linhasLidas = [];
    let achou = false;
    for (const nome of wb.SheetNames) {
      const rows = X.utils.sheet_to_json(wb.Sheets[nome], { header: 1, raw: true, defval: null });
      let h = -1, col = null;
      for (let i = 0; i < Math.min(rows.length, 40); i++) {
        const u = (rows[i] || []).map((c) => sa(c).toUpperCase());
        if (u.includes('GERENCIAL') && u.some((c) => c.includes('VALOR PAGO'))) {
          col = { g: u.indexOf('GERENCIAL'), d: u.findIndex((c) => c.includes('DOCTO')), f: u.indexOf('FORNECEDOR'), h: u.findIndex((c) => c.startsWith('HISTORICO')), dt: u.findIndex((c) => c.includes('DATA PAGTO')), v: u.findIndex((c) => c.includes('VALOR PAGO')) };
          h = i; break;
        }
      }
      if (h < 0) continue;
      achou = true;
      for (const r of rows.slice(h + 1)) {
        if (!r || r[col.g] == null) continue;
        const valor = Math.round(numero(r[col.v]) * 100) / 100, data = dataIso(r[col.dt]);
        if (!Number.isFinite(valor) || !data) continue;
        const c = classificar(r[col.g], r[col.f], r[col.h]);
        if (!c) continue;
        linhasLidas.push({ empresa, gerencial: limpa(r[col.g]), grupo: c.grupo, linha: c.linha, linha_incorrido: c.linha_incorrido, data, fornecedor: limpa(r[col.f]), documento: limpa(r[col.d]), historico: limpa(r[col.h]).slice(0, 200), valor, sublinha: c.linha === 'Equipamentos AT' ? sublinhaAT(r[col.f], r[col.h]) : '' });
      }
    }
    if (!achou) throw new Error('Nenhuma aba com as colunas Gerencial e Valor Pago foi encontrada.');
    const vistos = {};
    for (const p of linhasLidas) {
      const base = [p.empresa, p.documento, p.data, p.fornecedor, p.valor.toFixed(2)].join('|');
      vistos[base] = (vistos[base] || 0) + 1;
      p.id = (await sha1(`${base}|${vistos[base]}`)).slice(0, 12);
    }
    return linhasLidas;
  }
  function baixar(nomeArq, wbData) {
    return xlsx().then((X) => {
      const wb = X.utils.book_new();
      wbData.forEach(([nome, linhas]) => X.utils.book_append_sheet(wb, X.utils.aoa_to_sheet(linhas), nome));
      X.writeFile(wb, nomeArq);
    });
  }
  return { classificar, sublinhaAT, lerPlanilha, baixar, xlsx };
})();

(function () {
  const G = window.GS, A = window.GSA;
  const proxMes = () => {
    const inc = (dash.data('incorrido').data || []).reduce((m, r) => (r.mes > m ? r.mes : m), '');
    const base = inc || new Date().toISOString().slice(0, 7);
    const [y, m] = base.split('-').map(Number); const d = new Date(Date.UTC(y, m, 1));
    return d.toISOString().slice(0, 7);
  };
  let iniciado = false;
  dash.onData(() => {
    if (iniciado || dash.data('incorrido').status !== 'ok') return;
    iniciado = true;
    document.querySelectorAll('#form-reducao input[name=mes_inicio], #form-exportar input[name=mes_inicio]').forEach((i) => { if (!i.value) i.value = proxMes(); });
  });
  document.querySelectorAll('#form-reducao, #form-importar, #form-exportar').forEach((f) => f.addEventListener('submit', (e) => e.preventDefault()));

  // ---------- redução ----------
  let msgRed = { t: '', c: '' };
  dash.draw('reducao-msg', (el) => { el.textContent = msgRed.t; el.className = `gs-msg ${msgRed.c}`; });
  const avisoRed = (t, c) => { msgRed = { t, c }; dash.draw('reducao-msg'); };
  document.querySelectorAll('#reducao-salvar').forEach((b) => b.addEventListener('click', async () => {
    const f = document.getElementById('form-reducao'); if (!f) return;
    const empresa = f.elements.empresa.value, linha = f.elements.linha.value, motivo = f.elements.motivo.value.trim(), mes_inicio = f.elements.mes_inicio.value;
    const valor = Math.round(parseFloat(f.elements.valor.value) * 100) / 100;
    if (!(valor > 0)) return avisoRed('Informe o valor da redução.', 'err');
    if (!/^\d{4}-\d{2}$/.test(mes_inicio)) return avisoRed('Informe o mês a partir do qual a redução vale.', 'err');
    if (!motivo) return avisoRed('Informe o motivo da redução.', 'err');
    const grupo = G.grupoDe(linha);
    const ds = ['orcado_total', 'incorrido', 'contratos', 'reducoes'].map((id) => dash.data(id));
    if (ds.every((d) => d.status === 'ok')) {
      const l = G.linhas(grupo, empresa, ...ds.map((d) => d.data)).find((r) => r.linha === linha);
      if (!l) return avisoRed(`A ${empresa} não tem orçado em ${linha}.`, 'err');
      if (valor > l.saldo + 0.01) return avisoRed(`A redução (${G.reais(valor)}) é maior que o saldo a pagar de ${linha} na ${empresa} (${G.reais(l.saldo)}).`, 'err');
    }
    b.disabled = true;
    try {
      const db = await claude.use('db'); if (!db) throw new Error('sem db');
      await db.collection('data/gs/reducoes').add({ empresa, grupo, linha, valor, mes_inicio, motivo, criado_em: new Date().toISOString() });
      f.elements.valor.value = ''; f.elements.motivo.value = '';
      avisoRed('Redução salva. O orçado total e a curva já consideram o valor.', 'ok');
    } catch (e) { avisoRed('A redução não foi salva.', 'err'); }
    finally { b.disabled = false; }
  }));

  // ---------- importação ----------
  let previa = null; // {estado, msg, empresa, arquivo, novos, repetidos}
  dash.draw('importar-previa', (el) => {
    el.replaceChildren();
    if (!previa) return;
    const box = document.createElement('div'); box.className = 'gs-prev';
    const p = (t, cls) => { const x = document.createElement('p'); x.textContent = t; if (cls) x.className = cls; box.append(x); return x; };
    if (previa.estado === 'lendo') { p('Lendo a planilha…'); el.append(box); return; }
    if (previa.estado === 'erro') { p(previa.msg, 'gs-msg err'); el.append(box); return; }
    if (previa.estado === 'feito') { p(previa.msg, 'gs-msg ok'); el.append(box); return; }
    const n = previa.novos, tot = n.reduce((s, r) => s + r.valor, 0);
    const datas = n.map((r) => r.data).sort();
    p(`${previa.arquivo} · ${previa.empresa}`);
    p(`${G.nf0.format(n.length)} pagamentos novos, total de ${G.reais(tot)}${datas.length ? `, de ${datas[0].split('-').reverse().join('/')} a ${datas[datas.length - 1].split('-').reverse().join('/')}` : ''}. ${G.nf0.format(previa.repetidos)} já estavam no painel e serão ignorados.`);
    const porLinha = {}; n.forEach((r) => { const k = r.linha_incorrido || `${r.linha} (fora das linhas do painel)`; porLinha[k] = (porLinha[k] || 0) + r.valor; });
    Object.entries(porLinha).sort((a, b) => b[1] - a[1]).forEach(([k, v]) => p(`• ${k}: ${G.reais(v)}`, 'gs-ks'));
    if (!n.length) { p('Não há pagamentos novos para importar.'); el.append(box); return; }
    const acts = document.createElement('div'); acts.className = 'gs-acts';
    const ok = document.createElement('button'); ok.type = 'button'; ok.className = 'gs-btn gs-btn-p'; ok.textContent = 'Importar pagamentos';
    const no = document.createElement('button'); no.type = 'button'; no.className = 'gs-btn'; no.textContent = 'Cancelar';
    no.addEventListener('click', () => { previa = null; dash.draw('importar-previa'); });
    ok.addEventListener('click', async () => {
      ok.disabled = true;
      try {
        const db = await claude.use('db'); if (!db) throw new Error('sem db');
        await db.collection('data/gs/importacoes').add({ empresa: previa.empresa, arquivo: previa.arquivo, qtd: n.length, valor: Math.round(tot * 100) / 100, primeiro: datas[0], ultimo: datas[datas.length - 1], pagamentos: n, criado_em: new Date().toISOString() });
        previa = { estado: 'feito', msg: `${G.nf0.format(n.length)} pagamentos importados. O incorrido, a pesquisa e o histórico já foram atualizados.` };
        const f = document.getElementById('form-importar'); if (f) f.elements.arquivo.value = '';
      } catch (e) { previa = { estado: 'erro', msg: 'A importação não foi salva.' }; }
      dash.draw('importar-previa');
    });
    acts.append(ok, no); box.append(acts); el.append(box);
  });
  document.querySelectorAll('#form-importar input[name=arquivo]').forEach((inp) => inp.addEventListener('change', async () => {
    const arq = inp.files && inp.files[0]; if (!arq) return;
    const empresa = document.getElementById('form-importar').elements.empresa.value;
    previa = { estado: 'lendo' }; dash.draw('importar-previa');
    try {
      const lidos = await A.lerPlanilha(arq, empresa);
      const existentes = new Set((dash.data('pagamentos').data || []).map((r) => r.id));
      const novos = lidos.filter((r) => !existentes.has(r.id));
      previa = { estado: 'previa', empresa, arquivo: arq.name, novos, repetidos: lidos.length - novos.length };
    } catch (e) { previa = { estado: 'erro', msg: e.message || 'Não foi possível ler a planilha.' }; }
    dash.draw('importar-previa');
  }));

  // ---------- exportação ----------
  let msgExp = { t: '', c: '' };
  dash.draw('exportar-msg', (el) => { el.textContent = msgExp.t; el.className = `gs-msg ${msgExp.c}`; });
  document.querySelectorAll('#exportar-baixar').forEach((b) => b.addEventListener('click', async () => {
    const f = document.getElementById('form-exportar'); if (!f) return;
    const emp = f.elements.empresa.value, grupo = f.elements.grupo.value, ini = f.elements.mes_inicio.value || '';
    const ids = ['orcado_sublinhas', 'orcado_mensal', 'contratos', 'reducoes'];
    const ds = ids.map((id) => dash.data(id));
    if (ds.some((d) => d.status !== 'ok')) { msgExp = { t: 'Os dados ainda estão carregando. Tente de novo em instantes.', c: 'err' }; dash.draw('exportar-msg'); return; }
    const [subs, mensal, contratos, reducoes] = ds.map((d) => d.data);
    const ok = (r) => (!emp || r.empresa === emp) && (!grupo || (r.grupo || G.grupoDe(r.linha)) === grupo);
    const linhas = [];
    subs.filter(ok).forEach((r) => linhas.push({ empresa: r.empresa, grupo: r.grupo, linha: r.linha, sublinha: r.sublinha, mes: r.mes, valor: G.num(r.valor) }));
    contratos.filter(ok).forEach((c) => G.marcosDe(c).forEach((m) => linhas.push({ empresa: c.empresa, grupo: G.grupoContrato(c), linha: c.linha, sublinha: `Contrato novo: ${c.fornecedor}`, mes: m.mes, valor: G.num(m.valor) })));
    G.reducoesMensais(reducoes.filter(ok), mensal).forEach((r) => {
      const red = reducoes.find((x) => x.empresa === r.empresa && x.linha === r.linha);
      linhas.push({ empresa: r.empresa, grupo: r.grupo, linha: r.linha, sublinha: `Redução${red && red.motivo ? `: ${red.motivo}` : ''}`, mes: r.mes, valor: r.valor });
    });
    const meses = Array.from(new Set(linhas.map((r) => r.mes))).filter((m) => m && m >= ini).sort();
    if (!meses.length) { msgExp = { t: 'Não há valores previstos a partir desse mês.', c: 'err' }; dash.draw('exportar-msg'); return; }
    const chave = (r) => [r.empresa, r.grupo, r.linha, r.sublinha].join('\u0001');
    const mapa = new Map();
    linhas.filter((r) => r.mes >= ini).forEach((r) => { const k = chave(r); const a = mapa.get(k) || { r, v: {} }; a.v[r.mes] = (a.v[r.mes] || 0) + r.valor; mapa.set(k, a); });
    const ordemL = [...G.LINHAS[G.EQ], ...G.LINHAS[G.EP]];
    const itens = Array.from(mapa.values()).filter((a) => Object.values(a.v).some((x) => Math.abs(x) > 0.004))
      .sort((a, b) => a.r.empresa.localeCompare(b.r.empresa) || ordemL.indexOf(a.r.linha) - ordemL.indexOf(b.r.linha) || a.r.sublinha.localeCompare(b.r.sublinha));
    const cab = ['Empresa', 'Grupo', 'Linha', 'Sublinha', 'Total previsto', ...meses.map(G.mesCurto)];
    const r2 = (x) => Math.round(x * 100) / 100;
    const aba1 = [cab, ...itens.map((a) => { const vs = meses.map((m) => r2(a.v[m] || 0)); return [a.r.empresa, a.r.grupo, a.r.linha, a.r.sublinha, r2(vs.reduce((s, x) => s + x, 0)), ...vs]; })];
    const porLinha = new Map();
    itens.forEach((a) => { const k = [a.r.empresa, a.r.grupo, a.r.linha].join('\u0001'); const t = porLinha.get(k) || { r: a.r, v: {} }; meses.forEach((m) => { t.v[m] = (t.v[m] || 0) + (a.v[m] || 0); }); porLinha.set(k, t); });
    const aba2 = [['Empresa', 'Grupo', 'Linha', 'Total previsto', ...meses.map(G.mesCurto)], ...Array.from(porLinha.values()).map((t) => { const vs = meses.map((m) => r2(t.v[m] || 0)); return [t.r.empresa, t.r.grupo, t.r.linha, r2(vs.reduce((s, x) => s + x, 0)), ...vs]; })];
    b.disabled = true;
    try {
      await A.baixar(`Previsto_mensal_${emp ? emp.replace(/\s+/g, '_') : 'GS'}_${ini || 'todos'}.xlsx`, [['Por sublinha', aba1], ['Por linha', aba2]]);
      msgExp = { t: `Planilha gerada com ${itens.length} sublinhas e ${meses.length} meses.`, c: 'ok' };
    } catch (e) { msgExp = { t: e.message || 'Não foi possível gerar a planilha.', c: 'err' }; }
    finally { b.disabled = false; dash.draw('exportar-msg'); }
  }));

  // ---------- histórico ----------
  dash.draw('historico-lista', (el) => {
    const ds = ['contratos', 'reducoes', 'importacoes'].map((id) => dash.data(id));
    const vazio = (t) => { const tr = document.createElement('tr'); const td = document.createElement('td'); td.colSpan = 7; td.textContent = t; td.style.color = 'var(--color-fg-muted)'; tr.append(td); return tr; };
    if (ds.some((d) => d.status === 'loading')) { el.replaceChildren(vazio('Carregando…')); return; }
    const emp = dash.params().empresa || '';
    const itens = [];
    (ds[0].data || []).forEach((c) => itens.push({ col: 'data/gs/contratos', id: c.id, em: c.criado_em, tipo: 'Contrato novo', cls: 'c', empresa: c.empresa, linha: c.linha, desc: `${c.fornecedor} — marcos: ${G.marcosDe(c).map((m) => `${G.mesCurto(m.mes)} ${G.mi2(G.num(m.valor))} mi`).join(', ')}`, valor: G.num(c.valor) }));
    (ds[1].data || []).forEach((c) => itens.push({ col: 'data/gs/reducoes', id: c.id, em: c.criado_em, tipo: 'Redução', cls: 'r', empresa: c.empresa, linha: c.linha, desc: `${c.motivo} (a partir de ${G.mesLongo(c.mes_inicio)})`, valor: -G.num(c.valor) }));
    (ds[2].data || []).forEach((c) => itens.push({ col: 'data/gs/importacoes', id: c.id, em: c.criado_em, tipo: 'Pagamentos importados', cls: 'p', empresa: c.empresa, linha: '—', desc: `${c.arquivo}: ${G.nf0.format(G.num(c.qtd))} pagamentos de ${String(c.primeiro || '').split('-').reverse().join('/')} a ${String(c.ultimo || '').split('-').reverse().join('/')}`, valor: G.num(c.valor) }));
    const lista = itens.filter((i) => !emp || i.empresa === emp).sort((a, b) => String(b.em || '').localeCompare(String(a.em || '')));
    if (!lista.length) { el.replaceChildren(vazio('Nenhuma atualização registrada ainda.')); return; }
    el.replaceChildren(...lista.map((i) => {
      const tr = document.createElement('tr');
      const td = (t, cls) => { const x = document.createElement('td'); if (t instanceof Node) x.append(t); else x.textContent = t; if (cls) x.className = cls; return x; };
      const quando = i.em ? new Date(i.em).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '—';
      const tag = document.createElement('span'); tag.className = `gs-tipo ${i.cls}`; tag.textContent = i.tipo;
      const del = document.createElement('button'); del.type = 'button'; del.className = 'gs-btn'; del.textContent = 'Excluir';
      let armado = false;
      del.addEventListener('click', async () => {
        if (!armado) { armado = true; del.textContent = 'Confirmar exclusão'; return; }
        del.disabled = true;
        try { const db = await claude.use('db'); if (!db) throw new Error('sem db'); await db.doc(`${i.col}/${i.id}`).delete(); }
        catch (e) { del.disabled = false; armado = false; del.textContent = 'Não excluído'; }
      });
      tr.append(td(quando), td(tag), td(i.empresa || '—'), td(i.linha || '—'), td(i.desc, 'gs-wrap'), td(G.nf2.format(i.valor), 'gs-num' + (i.valor < 0 ? ' gs-neg' : '')), td(del));
      return tr;
    }));
  });
})();
