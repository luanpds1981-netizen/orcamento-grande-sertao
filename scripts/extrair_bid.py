"""Gera dados/bid.csv a partir da planilha BID - Capex SE.
Uso: python scripts/extrair_bid.py planilhas/BID_-_Capex_SE.xlsx [pasta_dados]
"""
import sys,os
ARQ = sys.argv[1] if len(sys.argv) > 1 else "planilhas/BID_-_Capex_SE.xlsx"
DADOS = sys.argv[2] if len(sys.argv) > 2 else "dados"
import openpyxl,csv,re
wb=openpyxl.load_workbook(ARQ,data_only=True,read_only=True)
EQ='Equipamentos e serviços'
LOTES={'GS I':('Lote 4 ','Lote 4'),'GS II':('Lote 6','Lote 6'),'GS III':('Lote 14','Lote 14')}
norm=lambda s:re.sub(r'\s+',' ',str(s or '')).strip().lower()
def tabela(ws):
    rows=list(ws.iter_rows(values_only=True))
    # find detailed block header 'Total com Difal' / 'Total Com Difal'
    for i,r in enumerate(rows):
        low=[norm(x) for x in r]
        if 'total com difal' in low:
            cc=low.index('total com difal');lc=None;start=i;break
    out={}
    for r in rows[start+1:start+20]:
        labs=[(j,norm(x)) for j,x in enumerate(r) if isinstance(x,str)]
        if not labs: continue
        j,lab=labs[-1] if len(labs)>1 and labs[0][1] in ('1.1',) else labs[0]
        # label is first string that is not numbering
        cand=[(j,l) for j,l in labs if not re.match(r'^\d+(\.\d+)?$',l)]
        if not cand: continue
        lab=cand[0][1];v=r[cc]
        if isinstance(v,(int,float)) and lab not in out: out[lab]=v
    return out,rows
res=[]
for emp,(sh,lote) in LOTES.items():
    ws=wb[sh];t,rows=tabela(ws)
    serv={}
    for r in rows:
        s=[x for x in r if isinstance(x,str)];n=[x for x in r if isinstance(x,(int,float))]
        if s and n:
            l=norm(s[0])
            if l in ('projeto básico e executivo','projeto - estudos elétricos') and l not in serv: serv[l]=n[0]
    comp=0
    for r in rows:
        s=[norm(x) for x in r if isinstance(x,str)];n=[x for x in r if isinstance(x,(int,float))]
        if 'se - compensador síncrono' in s and n: comp=n[0]
    linhas={'Equipamentos AT':t.get('equipamentos at'),'SPCS e Telecom':t.get('spcs & telecom'),'Materiais':t.get('equipamentos internos e materiais'),
            'Reator e transformador':t.get('reator'),'Compensador síncrono':comp or t.get('compensador sincrono',0),'Serviços':sum(serv.values())}
    print(emp,lote,{k:round(v or 0,2) for k,v in linhas.items()},serv)
    print('   AT subs',{k:round(v,2) for k,v in t.items() if k in ('disjuntor','chave seccionadora','transformador','para-raios','equipamentos at - doacao taesa','sobressalentes')})
    for k,v in linhas.items():
        if v: res.append([emp,lote,EQ,k,'',round(v,2)])
    for k,nm in [('disjuntor','Disjuntor'),('chave seccionadora','Chave seccionadora'),('transformador','Transformador (TC/TP)'),('para-raios','Para-raios'),('equipamentos at - doacao taesa','Doação TAESA'),('sobressalentes','Sobressalentes')]:
        if t.get(k): res.append([emp,lote,EQ,'Equipamentos AT',nm,round(t[k],2)])
with open(os.path.join(DADOS,'bid.csv'),'w',newline='') as f:
    w=csv.writer(f,lineterminator='\n');w.writerow(['empresa','lote','grupo','linha','sublinha','valor']);w.writerows(res)
