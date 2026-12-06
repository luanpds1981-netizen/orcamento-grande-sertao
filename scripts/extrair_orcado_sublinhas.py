"""Gera dados/orcado_mensal_sublinhas.csv: orçado mês a mês por empresa, linha e sublinha (aba CAPEX).
Uso: python scripts/extrair_orcado_sublinhas.py [pasta_planilhas] [pasta_saida]
"""
import sys, os, glob, re, csv, datetime, collections
import openpyxl
PASTA = sys.argv[1] if len(sys.argv) > 1 else 'planilhas'
SAIDA = sys.argv[2] if len(sys.argv) > 2 else 'dados'
EQ = 'Equipamentos e serviços'; EP = 'Engenharia do proprietário'
norm = lambda s: re.sub(r'\s+', ' ', str(s or '').strip())
low = lambda s: norm(s).lower()
EMPRESAS = {'GS I': 'PL-GS_I-', 'GS II': 'PL-GS_II-', 'GS III': 'PL-GS_III-'}
# linha -> (rótulo do pai, prefixos aceitos nos filhos)
LINHAS = [
    ('Equipamentos AT', 'se_equipamentos at', ('se_equipamentos at',)),
    ('SPCS e Telecom', 'se_spcs e telecom', ('se_spcs',)),
    ('Materiais', 'se_equipamentos internos e materiais', ('se_equipamentos internos', 'seaux', 'saux')),
    ('Reator e transformador', 'se_reator / transformador', ('se_reator', 'se - reator', 'se transformador')),
    ('Compensador síncrono', 'se_compensador síncrono', ('se_compensador',)),
]
SERV = [('Projeto básico', lambda s: s == 'se_projeto básico'), ('Projeto executivo', lambda s: s == 'se_projeto executivo'),
        ('Projeto executivo - contingências', lambda s: s.startswith('se_projeto executivo') and 'conting' in s),
        ('Estudos elétricos', lambda s: s == 'se_estudos elétricos')]
EPS = [('Lmeng - GD', lambda s: s.endswith('- lmeng - gd')), ('Lmeng - SE', lambda s: s.endswith('- lmeng - se')), ('Fauke', lambda s: s.endswith('- fauke')),
       ('TAF Equipamento', lambda s: s.endswith('- taf equipamento') or s.endswith('- fauke taf')), ('TAF Equip (dez/2026)', lambda s: 'taf equip (dez/2026)' in s),
       ('Comissionamento', lambda s: s.endswith('- comissionamento sem atualização') or s.endswith('- comissionamento'))]

def ler(padrao):
    arqs = glob.glob(os.path.join(PASTA, padrao))
    if len(arqs) != 1: raise SystemExit(f'Esperava 1 arquivo para {padrao}, achei {len(arqs)}')
    ws = openpyxl.load_workbook(arqs[0], data_only=True, read_only=True)['CAPEX']
    rows = list(ws.iter_rows(min_row=1, max_row=ws.max_row, max_col=140, values_only=True))
    for hi, r in enumerate(rows):
        l = [low(x) for x in r]
        if 'valor total' in l and any('área de negócio' in x for x in l): break
    l = [low(x) for x in rows[hi]]
    lc = [i for i, x in enumerate(l) if 'área de negócio' in x][0]; vc = l.index('valor total')
    meses = [(i, x.strftime('%Y-%m')) for i, x in enumerate(rows[hi]) if isinstance(x, datetime.datetime) and i > vc]
    return rows[hi + 1:], lc, vc, meses

def mensal(r, meses):
    return {m: r[i] for i, m in meses if isinstance(r[i], (int, float)) and abs(r[i]) > 0.004}

saida = []
for emp, pre in EMPRESAS.items():
    rows, lc, vc, meses = ler(pre + '*SE_Equipamentos*.xlsx')
    labels = [low(r[lc]) for r in rows]
    for linha, pai, prefs in LINHAS:
        if pai not in labels: continue
        i0 = labels.index(pai)
        filhos = []
        for j in range(i0 + 1, len(rows)):
            if not labels[j].startswith(prefs): break
            filhos.append(rows[j])
        pai_meses = mensal(rows[i0], meses)
        soma = collections.Counter()
        vistos = collections.Counter()
        for r in filhos:
            nome = norm(r[lc])
            sub = nome.split(' - ', 1)[1] if ' - ' in nome else ('Geral' if low(nome) == pai else nome.replace('SE_', '').replace('SE ', ''))
            vistos[sub] += 1
            if vistos[sub] > 1: sub = f'{sub} ({vistos[sub]})'
            for m, v in mensal(r, meses).items():
                saida.append([emp, EQ, linha, sub, m, round(v, 2)]); soma[m] += v
        for m, v in pai_meses.items():
            dif = v - soma.get(m, 0)
            if abs(dif) > 0.5: saida.append([emp, EQ, linha, 'Sem sublinha na planilha', m, round(dif, 2)])
    for sub, fn in SERV:
        for j, s in enumerate(labels):
            if fn(s):
                for m, v in mensal(rows[j], meses).items(): saida.append([emp, EQ, 'Serviços', sub, m, round(v, 2)])
    rows, lc, vc, meses = ler(pre + '*Engenharia*.xlsx')
    for j, r in enumerate(rows):
        s = low(r[lc])
        for linha, fn in EPS:
            if fn(s):
                for m, v in mensal(r, meses).items(): saida.append([emp, EP, linha, linha, m, round(v, 2)])
                break
with open(os.path.join(SAIDA, 'orcado_mensal_sublinhas.csv'), 'w', newline='') as f:
    w = csv.writer(f, lineterminator='\n'); w.writerow(['empresa', 'grupo', 'linha', 'sublinha', 'mes', 'valor']); w.writerows(saida)
print(len(saida), 'linhas')
