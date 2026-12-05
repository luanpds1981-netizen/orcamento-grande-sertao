"""Gera dados/orcado_total.csv, dados/orcado_mensal.csv e dados/incorrido.csv a partir das planilhas do P&C.
Uso: python scripts/extrair_orcado_incorrido.py [pasta_planilhas] [pasta_saida]
Variável ULTIMO_MES (AAAA-MM): último mês fechado de incorrido. Padrão 2026-10.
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
import openpyxl,json,datetime,glob,re,collections,csv
FILES={'GS I':{'SE':'PL-GS_I-*SE_Equipamentos*.xlsx','EP':'PL-GS_I-*Engenharia*.xlsx','MOV':('PL-GS_I-*SE_Equipamentos*.xlsx','Movimentação Financeira')},
       'GS II':{'SE':'PL-GS_II-*SE_Equipamentos*.xlsx','EP':'PL-GS_II-*Engenharia*.xlsx','MOV':('PL-GS_II-*SE_Equipamentos*.xlsx','Movimentação Caixa')},
       'GS III':{'SE':'PL-GS_III-*SE_Equipamentos*.xlsx','EP':'PL-GS_III-*Engenharia*.xlsx','MOV':('PL-GS_III-*SE_Equipamentos*.xlsx','Movimentação Caixa')}}
# Último mês fechado de incorrido (engenharia do proprietário usa os meses realizados da aba CAPEX)
EQ='Equipamentos e serviços'; EP='Engenharia do proprietário'
norm=lambda s:re.sub(r'\s+',' ',str(s or '').strip().lower())
SE_CATS=[('Equipamentos AT',lambda s:s=='se_equipamentos at'),('SPCS e Telecom',lambda s:s=='se_spcs e telecom'),
 ('Materiais',lambda s:s=='se_equipamentos internos e materiais'),('Reator e transformador',lambda s:s=='se_reator / transformador'),
 ('Compensador síncrono',lambda s:s=='se_compensador síncrono')]
SERV_SUB=[('Projeto básico',lambda s:s=='se_projeto básico'),('Projeto executivo',lambda s:s=='se_projeto executivo'),
 ('Projeto executivo - contingências',lambda s:s.startswith('se_projeto executivo') and 'conting' in s),
 ('Estudos elétricos',lambda s:s=='se_estudos elétricos')]
EP_SUB=[('Lmeng - GD',lambda s:s.endswith('- lmeng - gd')),('Lmeng - SE',lambda s:s.endswith('- lmeng - se')),
 ('Fauke',lambda s:s.endswith('- fauke')),('TAF Equipamento',lambda s:s.endswith('- taf equipamento') or s.endswith('- fauke taf')),
 ('TAF Equip (dez/2026)',lambda s:'taf equip (dez/2026)' in s),('Comissionamento',lambda s:s.endswith('- comissionamento sem atualização') or s.endswith('- comissionamento'))]
def rows_of(pre):
    f=arquivo(pre)
    ws=openpyxl.load_workbook(f,data_only=True,read_only=True)['CAPEX']
    rows=list(ws.iter_rows(min_row=1,max_row=ws.max_row,max_col=140,values_only=True))
    for hi,r in enumerate(rows):
        low=[norm(x) for x in r]
        if 'valor total' in low and any('área de negócio' in x for x in low): break
    low=[norm(x) for x in rows[hi]];lc=[i for i,x in enumerate(low) if 'área de negócio' in x][0];vc=low.index('valor total')
    months=[(i,x.strftime('%Y-%m')) for i,x in enumerate(rows[hi]) if isinstance(x,datetime.datetime) and i>vc]
    return rows[hi+1:],lc,vc,months
def pick(pre,cats,label_log):
    rows,lc,vc,months=rows_of(pre);out={}
    for r in rows:
        s=norm(r[lc])
        for k,fn in cats:
            if fn(s):
                label_log.append((pre,k,r[lc],r[vc]))
                o=out.setdefault(k,{'total':0,'months':collections.Counter()})
                o['total']+=r[vc] if isinstance(r[vc],(int,float)) else 0
                for i,m in months:
                    if isinstance(r[i],(int,float)): o['months'][m]+=r[i]
                break
    return out
def pick_first(pre,cats):
    rows,lc,vc,months=rows_of(pre);out={}
    for r in rows:
        s=norm(r[lc])
        for k,fn in cats:
            if k not in out and fn(s):
                out[k]={'total':r[vc],'months':collections.Counter({m:r[i] for i,m in months if isinstance(r[i],(int,float))})}
    return out
log=[];B={}
for e,d in FILES.items():
    B[e]={EQ:pick_first(d['SE'],SE_CATS)}
    sv=pick(d['SE'],SERV_SUB,log)
    B[e][EQ]['Serviços']={'total':sum(v['total'] for v in sv.values()),'months':sum((v['months'] for v in sv.values()),collections.Counter())}
    B[e]['_serv_sub']=sv
    B[e][EP]=pick(d['EP'],EP_SUB,log)
for l in log: print(l)
# incurred
SERV_MOV=('se_projeto básico','se_projeto executivo','se_estudos elétricos')
def movcat(g):
    s=norm(g)
    for k,fn in SE_CATS:
        if s.startswith(k and {'Equipamentos AT':'se_equipamentos at','SPCS e Telecom':'se_spcs','Materiais':'se_equipamentos internos','Reator e transformador':'se_reator','Compensador síncrono':'se_compensador'}[k]): return k
    if s.startswith(SERV_MOV): return 'Serviços'
    return None
I={}
for e,d in FILES.items():
    pre,sh=d['MOV'];f=arquivo(pre)
    ws=openpyxl.load_workbook(f,data_only=True,read_only=True)[sh];hdr=None;m=collections.Counter();labs=collections.Counter()
    for r in ws.iter_rows(min_row=1,max_col=12,values_only=True):
        if hdr is None:
            u=[str(x).strip().upper() if x is not None else '' for x in r]
            if 'N° DOCTO' in u: hdr=u;gi=[j for j,h in enumerate(u) if h][0];di=u.index('DATA PAGTO');vi=u.index('VALOR PAGO')
            continue
        g,v,dd=r[gi],r[vi],r[di]
        if g is None or not isinstance(v,(int,float)) or not isinstance(dd,datetime.datetime): continue
        c=movcat(g)
        if c: m[(c,dd.strftime('%Y-%m'))]+=v
        if c=='Serviços': labs[str(g)]+=v
    I[e]=m;print(e,'serv labels',labs)
LAST=os.environ.get('ULTIMO_MES','2026-10')
with open(os.path.join(SAIDA,'orcado_total.csv'),'w',newline='') as f1, open(os.path.join(SAIDA,'orcado_mensal.csv'),'w',newline='') as f2, open(os.path.join(SAIDA,'incorrido.csv'),'w',newline='') as f3:
    w1,w2,w3=csv.writer(f1,lineterminator='\n'),csv.writer(f2,lineterminator='\n'),csv.writer(f3,lineterminator='\n')
    w1.writerow(['empresa','grupo','linha','valor']);w2.writerow(['empresa','grupo','linha','mes','valor']);w3.writerow(['empresa','grupo','linha','mes','valor'])
    for e in FILES:
        for g in (EQ,EP):
            order=[k for k,_ in SE_CATS]+['Serviços'] if g==EQ else [k for k,_ in EP_SUB]
            for k in order:
                if k not in B[e][g]: continue
                o=B[e][g][k];w1.writerow([e,g,k,round(o['total'],2)])
                for mm,v in sorted(o['months'].items()):
                    if abs(v)>0.004: w2.writerow([e,g,k,mm,round(v,2)])
                if g==EP:
                    for mm,v in sorted(o['months'].items()):
                        if mm<=LAST and abs(v)>0.004: w3.writerow([e,g,k,mm,round(v,2)])
        for (c,mm),v in sorted(I[e].items()):
            if abs(v)>0.004: w3.writerow([e,EQ,c,mm,round(v,2)])
# summary
for e in FILES:
    for g in (EQ,EP):
        for k,o in B[e][g].items():
            s=sum(o['months'].values()); inc=sum(v for (c,mm),v in I[e].items() if c==k) if g==EQ else sum(v for mm,v in o['months'].items() if mm<=LAST)
            cap=sum(v for mm,v in o['months'].items() if mm<=LAST)
            print(f'{e:6} {k:28} tot {o["total"]:15,.2f} meses {s:15,.2f} inc {inc:14,.2f} capex<=out {cap:14,.2f}')
