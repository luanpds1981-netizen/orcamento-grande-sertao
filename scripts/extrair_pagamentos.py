"""Gera dados/pagamentos.json (lista de pagamentos para a aba de pesquisa).
Uso: python scripts/extrair_pagamentos.py [pasta_planilhas] [pasta_saida]
"""
import sys, os
PASTA = sys.argv[1] if len(sys.argv) > 1 else 'planilhas'
SAIDA = sys.argv[2] if len(sys.argv) > 2 else 'dados'
def arquivo(padrao):
    import glob
    achados = glob.glob(os.path.join(PASTA, padrao))
    if len(achados) != 1:
        raise SystemExit(f'Esperava 1 arquivo para {padrao} em {PASTA}, achei {len(achados)}')
    return achados[0]
import openpyxl,glob,datetime,re,json,collections
SRC={'GS I':('PL-GS_I-*SE_Equipamentos*.xlsx','Movimentação Financeira'),'GS II':('PL-GS_II-*SE_Equipamentos*.xlsx','Movimentação Caixa'),'GS III':('PL-GS_III-*SE_Equipamentos*.xlsx','Movimentação Caixa')}
EQ='Equipamentos e serviços';EP='Engenharia do proprietário'
norm=lambda s:re.sub(r'\s+',' ',str(s or '').strip().lower())
def cat(g):
    s=norm(g)
    if s.startswith('engenharia do propriet'): return EP,'Engenharia do proprietário'
    for p,k in [('se_equipamentos at','Equipamentos AT'),('se_spcs','SPCS e Telecom'),('se_equipamentos internos','Materiais'),('se_reator','Reator e transformador'),('se_compensador','Compensador síncrono')]:
        if s.startswith(p): return EQ,k
    if s.startswith(('se_projeto básico','se_projeto executivo','se_estudos elétricos')): return EQ,'Serviços'
    return None
out=[];tot=collections.Counter()
for e,(pre,sh) in SRC.items():
    f=arquivo(pre)
    ws=openpyxl.load_workbook(f,data_only=True,read_only=True)[sh];hdr=None
    for r in ws.iter_rows(min_row=1,max_col=12,values_only=True):
        if hdr is None:
            u=[str(x).strip().upper() if x is not None else '' for x in r]
            if 'N° DOCTO' in u: hdr=u;gi=[j for j,h in enumerate(u) if h][0];di=u.index('DATA PAGTO');vi=u.index('VALOR PAGO');fi=u.index('FORNECEDOR');ni=u.index('N° DOCTO');hi=u.index('HISTÓRICO')
            continue
        g,v,d=r[gi],r[vi],r[di]
        if g is None or not isinstance(v,(int,float)) or not isinstance(d,datetime.datetime): continue
        c=cat(g)
        if not c: continue
        out.append({'empresa':e,'gerencial':re.sub(r'\s+',' ',str(g).strip()),'grupo':c[0],'linha':c[1],'data':d.strftime('%Y-%m-%d'),'fornecedor':re.sub(r'\s+',' ',str(r[fi] or '').strip()),'documento':re.sub(r'\s+',' ',str(r[ni] or '').strip()),'historico':re.sub(r'\s+',' ',str(r[hi] or '').strip())[:200],'valor':round(v,2)})
        tot[(e,c[1])]+=v
out.sort(key=lambda x:(x['data'],x['empresa']),reverse=True)
for i,x in enumerate(out): x['id']=f'p{i+1}'
json.dump(out,open(os.path.join(SAIDA,'pagamentos.json'),'w'),ensure_ascii=False)
print(len(out), 'pagamentos')
for k,v in sorted(tot.items()): print(k,round(v,2))
