window.GS = (function () {
  const EQ = 'Equipamentos e serviços', EP = 'Engenharia do proprietário';
  const LINHAS = {
    [EQ]: ['Equipamentos AT', 'SPCS e Telecom', 'Materiais', 'Reator e transformador', 'Compensador síncrono', 'Serviços'],
    [EP]: ['Lmeng - GD', 'Lmeng - SE', 'Fauke', 'TAF Equipamento', 'TAF Equip (dez/2026)', 'Comissionamento']
  };
  const SUBLINHAS_AT = ['Disjuntor', 'Chave seccionadora', 'Transformador (TC/TP)', 'Para-raios', 'Reator de neutro / bobinas', 'ICMS Difal', 'Impostos retidos', 'Outros / a classificar'];
  const LOTES = { 'GS I': 'Lote 4', 'GS II': 'Lote 6', 'GS III': 'Lote 14' };
  const grupoDe = (linha) => (LINHAS[EP].includes(linha) ? EP : EQ);
  const ICONES = {
    'Equipamentos AT': '<path d="M12 2.5L7.5 21.5M12 2.5l4.5 19M8.8 9h6.4M7.6 14.5h8.8M6.3 20h11.4M9 9l6.2 5.5M15 9l-6.2 5.5M5 6.5h14"/>',
    'SPCS e Telecom': '<rect x="3" y="4" width="18" height="12" rx="2"/><path d="M8.5 20h7M12 16v4M6.5 11l2.5-2.5 3 3.5 2.5-4 3 3"/>',
    'Materiais': '<path d="M3 13h8v8H3zM13 13h8v8h-8zM8 3h8v8H8zM6 13v3M16 13v3M11 3v3"/>',
    'Reator e transformador': '<rect x="6" y="9.5" width="12" height="10.5" rx="1.5"/><path d="M9 9.5V5.5M12 9.5V4M15 9.5V5.5M8 5.5h2M11 4h2M14 5.5h2M3.5 11.5v6.5M20.5 11.5v6.5M3.5 13.5H6M3.5 16H6M18 13.5h2.5M18 16h2.5M8.5 20v1.5M15.5 20v1.5"/>',
    'Compensador síncrono': '<circle cx="12" cy="12" r="9"/><path d="M6.5 12c1.4-3.2 3.6-3.2 5.5 0s4.1 3.2 5.5 0"/>',
    'Serviços': '<path d="M12 1v1.5"/><circle cx="12" cy="6" r="3.3"/><path d="M8.7 6v6M15.3 6v2.8a1.6 1.6 0 1 1-1.6 1.6"/><path d="M2.5 14.5h3v7h-3zM5.5 15.5l3-1.2h4a1.4 1.4 0 0 1 0 2.8h-3M5.5 20h4l5.5-2 4.2-2.2a1.3 1.3 0 0 0-1.2-2.4l-4.3 1.9"/>',
    'Lmeng - GD': '<rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 3h6v3H9zM9 12.5l2 2 4-4"/>',
    'Lmeng - SE': '<path d="M13 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h4M13 3l5 5v2M13 3v5h5"/><circle cx="16" cy="16" r="3"/><path d="M18.2 18.2L21 21"/>',
    'Fauke': '<path d="M3 18h18M5 18v-2.5a7 7 0 0 1 14 0V18M10 9V5.5h4V9"/>',
    'TAF Equipamento': '<rect x="4" y="4" width="16" height="16" rx="3"/><path d="M8 12l3 3 5-6"/>',
    'TAF Equip (dez/2026)': '<rect x="4" y="5" width="16" height="16" rx="2"/><path d="M16 3v4M8 3v4M4 11h16M9 16l2 2 4-4"/>',
    'Comissionamento': '<path d="M12 3v9M6.4 6.4a8 8 0 1 0 11.2 0"/>',
    'Disjuntor': '<path d="M3 12h5M16 12h5M8 12l7-5"/><circle cx="8" cy="12" r="1.3"/><circle cx="16" cy="12" r="1.3"/>',
    'Chave seccionadora': '<path d="M3 16h5M16 16h5M8 16l8-9"/><circle cx="8" cy="16" r="1.3"/><path d="M14.5 14v4"/>',
    'Transformador (TC/TP)': '<circle cx="9" cy="12" r="5"/><circle cx="15" cy="12" r="5"/>',
    'Para-raios': '<path d="M12 3v4M13.5 7L9 13h4l-2 5 5-7h-4l1.5-4M7 21h10M12 18v3"/>',
    'Reator de neutro / bobinas': '<path d="M3 12h2c0-3.5 3-3.5 3 0s3 3.5 3 0 3-3.5 3 0 3 3.5 3 0h4"/>',
    'ICMS Difal': '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 14l6-6"/><circle cx="9.5" cy="8.5" r=".8"/><circle cx="14.5" cy="13.5" r=".8"/>',
    'Impostos retidos': '<path d="M6 3h12v18l-3-2-3 2-3-2-3 2zM9 8h6M9 12h6M9 16h3"/>',
    'Outros / a classificar': '<circle cx="12" cy="12" r="9"/><path d="M9.5 9.5a2.5 2.5 0 1 1 3.5 2.3c-.7.3-1 .8-1 1.5v.7M12 17h.01"/>'
  };
  const P = 'fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"';
  function icone(nome, pequeno) {
    const s = document.createElement('span'); s.className = pequeno ? 'gs-ic gs-ic-sm' : 'gs-ic'; s.setAttribute('aria-hidden', 'true');
    s.innerHTML = `<svg viewBox="0 0 24 24" ${P}>${ICONES[nome] || '<circle cx="12" cy="12" r="4"/>'}</svg>`;
    return s;
  }
  const MESES = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];
  const num = (v) => { const n = typeof v === 'number' ? v : parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) ? n : 0; };
  const r2 = (v) => Math.round(v * 100) / 100;
  const nf1 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 1, maximumFractionDigits: 1 });
  const nf2 = new Intl.NumberFormat('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const nf0 = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 0 });
  const mi1 = (v) => `R$ ${nf1.format(v / 1e6)} mi`;
  const mi2 = (v) => nf2.format(v / 1e6);
  const reais = (v) => `R$ ${nf2.format(v)}`;
  const pct = (p) => `${nf1.format(p)}%`;
  const mesCurto = (m) => (m && m.length >= 7) ? `${MESES[+m.slice(5, 7) - 1]}/${m.slice(2, 4)}` : '—';
  const mesLongo = (m) => (m && m.length >= 7) ? `${MESES[+m.slice(5, 7) - 1]}/${m.slice(0, 4)}` : '—';
  const enc = (s) => String(s).replace(/%/g, '%25').replace(/&/g, '%26').replace(/=/g, '%3D').replace(/,/g, '%2C');
  const marcosDe = (c) => { let m = c.marcos; if (typeof m === 'string') { try { m = JSON.parse(m); } catch (e) { m = []; } } return Array.isArray(m) ? m : []; };
  const grupoContrato = (c) => c.grupo || grupoDe(c.linha);
  function mark(tag, src, field, where, text) {
    const s = document.createElement(tag);
    s.dataset.source = src; s.dataset.field = field;
    if (where === 0) s.dataset.row = '0'; else if (where) s.dataset.where = where;
    s.textContent = text; return s;
  }
  function linhas(grupo, emp, orcado_total, incorrido, contratos, reducoes) {
    const ok = (r) => r.grupo === grupo && (!emp || r.empresa === emp);
    const okA = (c) => grupoContrato(c) === grupo && (!emp || c.empresa === emp);
    const acc = {};
    const get = (l) => (acc[l] = acc[l] || { linha: l, orcado_pc: 0, contratos: 0, reducoes: 0, incorrido: 0 });
    orcado_total.filter(ok).forEach((r) => { get(r.linha).orcado_pc += num(r.valor); });
    incorrido.filter(ok).forEach((r) => { get(r.linha).incorrido += num(r.valor); });
    (contratos || []).filter(okA).forEach((c) => { get(c.linha).contratos += num(c.valor); });
    (reducoes || []).filter(okA).forEach((c) => { get(c.linha).reducoes += num(c.valor); });
    return LINHAS[grupo].filter((l) => acc[l]).map((l) => {
      const a = acc[l]; const ajustes = a.contratos - a.reducoes; const orcado = a.orcado_pc + ajustes;
      return { linha: l, orcado_pc: r2(a.orcado_pc), contratos: r2(a.contratos), reducoes: r2(a.reducoes), ajustes: r2(ajustes), orcado: r2(orcado), incorrido: r2(a.incorrido), saldo: r2(orcado - a.incorrido), pct: orcado ? Math.round(a.incorrido / orcado * 1000) / 10 : 0 };
    });
  }
  // Distribui cada redução pelos meses de orçado da mesma empresa e linha, a partir do mês informado, na proporção do orçado de cada mês.
  function reducoesMensais(reducoes, orcado_mensal) {
    const out = [];
    (reducoes || []).forEach((red) => {
      const v = num(red.valor); if (!(v > 0)) return;
      const ini = red.mes_inicio || '';
      const base = (orcado_mensal || []).filter((r) => r.empresa === red.empresa && r.linha === red.linha && r.mes >= ini && num(r.valor) > 0);
      const tot = base.reduce((s, r) => s + num(r.valor), 0);
      const grupo = red.grupo || grupoDe(red.linha);
      if (!tot) { out.push({ empresa: red.empresa, grupo, linha: red.linha, mes: ini, valor: -v }); return; }
      base.forEach((r) => out.push({ empresa: red.empresa, grupo, linha: red.linha, mes: r.mes, valor: -v * num(r.valor) / tot }));
    });
    return out;
  }
  function totais(linhasRows, incorrido, grupo) {
    const t = { orcado_pc: 0, contratos: 0, reducoes: 0, ajustes: 0, orcado: 0, incorrido: 0, saldo: 0 };
    (linhasRows || []).forEach((r) => { Object.keys(t).forEach((k) => { t[k] += num(r[k]); }); });
    Object.keys(t).forEach((k) => { t[k] = r2(t[k]); });
    t.pct = t.orcado ? Math.round(t.incorrido / t.orcado * 1000) / 10 : 0;
    t.ultimo_mes = (incorrido || []).filter((r) => r.grupo === grupo).reduce((m, r) => (r.mes > m ? r.mes : m), '');
    return [t];
  }
  function curva(grupo, emp, orcado_mensal, incorrido, contratos, reducoes) {
    const ok = (r) => r.grupo === grupo && (!emp || r.empresa === emp);
    const o = {}, i = {};
    orcado_mensal.concat(reducoesMensais(reducoes, orcado_mensal)).filter(ok).forEach((r) => { o[r.mes] = (o[r.mes] || 0) + num(r.valor); });
    (contratos || []).filter((c) => grupoContrato(c) === grupo && (!emp || c.empresa === emp)).forEach((c) => marcosDe(c).forEach((m) => { if (m && m.mes) o[m.mes] = (o[m.mes] || 0) + num(m.valor); }));
    incorrido.filter(ok).forEach((r) => { i[r.mes] = (i[r.mes] || 0) + num(r.valor); });
    const ultimo = incorrido.filter((r) => r.grupo === grupo).reduce((m, r) => (r.mes > m ? r.mes : m), '');
    const meses = Array.from(new Set([...Object.keys(o), ...Object.keys(i)])).sort();
    let ao = 0, ai = 0;
    return meses.map((mes) => {
      ao += o[mes] || 0; const inc = mes <= ultimo;
      if (inc) ai += i[mes] || 0;
      return { mes, orcado_mes: r2(o[mes] || 0), incorrido_mes: inc ? r2(i[mes] || 0) : null, orcado_acum: r2(ao), incorrido_acum: inc ? r2(ai) : null };
    });
  }
  function comparaBid(emp, bid, linhasRows) {
    const ok = (r) => !r.sublinha && (!emp || r.empresa === emp);
    const b = {};
    (bid || []).filter(ok).forEach((r) => { b[r.linha] = (b[r.linha] || 0) + num(r.valor); });
    const l = {}; (linhasRows || []).forEach((r) => { l[r.linha] = r; });
    return LINHAS[EQ].filter((k) => b[k] || l[k]).map((k) => {
      const bv = r2(b[k] || 0), o = l[k] ? num(l[k].orcado) : 0, inc = l[k] ? num(l[k].incorrido) : 0;
      return { linha: k, bid: bv, orcado: r2(o), saldo_bid: r2(bv - o), incorrido: r2(inc), pct_bid: bv ? Math.round(inc / bv * 1000) / 10 : 0 };
    });
  }
  function totalBid(rows, emp) {
    const t = { bid: 0, orcado: 0, saldo_bid: 0, incorrido: 0 };
    (rows || []).forEach((r) => Object.keys(t).forEach((k) => { t[k] += num(r[k]); }));
    Object.keys(t).forEach((k) => { t[k] = r2(t[k]); });
    t.pct_bid = t.bid ? Math.round(t.incorrido / t.bid * 1000) / 10 : 0;
    t.lotes = emp ? `${LOTES[emp]} (${emp})` : 'Lotes 4, 6 e 14';
    return [t];
  }
  return { EQ, EP, LINHAS, SUBLINHAS_AT, LOTES, grupoDe, icone, reducoesMensais, num, r2, mi1, mi2, reais, pct, nf0, nf2, mesCurto, mesLongo, enc, marcosDe, grupoContrato, mark, linhas, totais, curva, comparaBid, totalBid };
})();

dash.calc('linhas_eq', {
  inputs: ['orcado_total', 'incorrido', 'contratos', 'reducoes'],
  title: 'Equipamentos e serviços por linha',
  description: 'Orçado do P&C mais contratos novos e menos reduções, incorrido e saldo a pagar de cada linha de equipamentos e serviços, para a empresa escolhida (ou as três somadas).',
  fn: (orcado_total, incorrido, contratos, reducoes) => window.GS.linhas('Equipamentos e serviços', dash.params().empresa || '', orcado_total, incorrido, contratos, reducoes)
});
dash.calc('linhas_ep', {
  inputs: ['orcado_total', 'incorrido', 'contratos', 'reducoes'],
  title: 'Engenharia do proprietário por linha',
  description: 'Orçado do P&C mais contratos novos e menos reduções, incorrido e saldo a pagar de cada linha de engenharia do proprietário, para a empresa escolhida (ou as três somadas).',
  fn: (orcado_total, incorrido, contratos, reducoes) => window.GS.linhas('Engenharia do proprietário', dash.params().empresa || '', orcado_total, incorrido, contratos, reducoes)
});
dash.calc('kpis_eq', {
  inputs: ['linhas_eq', 'incorrido'],
  title: 'Totais de equipamentos e serviços',
  description: 'Soma das linhas: orçado total, contratos novos, incorrido, saldo a pagar, % incorrido e último mês com incorrido.',
  fn: (linhas_eq, incorrido) => window.GS.totais(linhas_eq, incorrido, 'Equipamentos e serviços')
});
dash.calc('kpis_ep', {
  inputs: ['linhas_ep', 'incorrido'],
  title: 'Totais de engenharia do proprietário',
  description: 'Soma das linhas: orçado total, contratos novos, incorrido, saldo a pagar, % incorrido e último mês com incorrido.',
  fn: (linhas_ep, incorrido) => window.GS.totais(linhas_ep, incorrido, 'Engenharia do proprietário')
});
dash.calc('curva_eq', {
  inputs: ['orcado_mensal', 'incorrido', 'contratos', 'reducoes'],
  title: 'Curva mensal de equipamentos e serviços',
  description: 'Orçado mês a mês do P&C mais os marcos dos contratos novos e menos as reduções, e incorrido por mês, com os acumulados.',
  fn: (orcado_mensal, incorrido, contratos, reducoes) => window.GS.curva('Equipamentos e serviços', dash.params().empresa || '', orcado_mensal, incorrido, contratos, reducoes)
});
dash.calc('curva_ep', {
  inputs: ['orcado_mensal', 'incorrido', 'contratos', 'reducoes'],
  title: 'Curva mensal de engenharia do proprietário',
  description: 'Orçado mês a mês do P&C mais os marcos dos contratos novos e menos as reduções, e incorrido por mês, com os acumulados.',
  fn: (orcado_mensal, incorrido, contratos, reducoes) => window.GS.curva('Engenharia do proprietário', dash.params().empresa || '', orcado_mensal, incorrido, contratos, reducoes)
});
dash.calc('bid_eq', {
  inputs: ['bid', 'linhas_eq'],
  title: 'Orçado atual x BID por linha',
  description: 'BID (orçamento inicial, com Difal) de cada linha ao lado do orçado atual e do incorrido. Saldo vs BID = BID menos orçado atual.',
  fn: (bid, linhas_eq) => window.GS.comparaBid(dash.params().empresa || '', bid, linhas_eq)
});
dash.calc('bid_total', {
  inputs: ['bid_eq'],
  title: 'Orçado atual x BID, total',
  description: 'Soma das linhas da comparação com o BID e o % do BID já incorrido.',
  fn: (bid_eq) => window.GS.totalBid(bid_eq, dash.params().empresa || '')
});
