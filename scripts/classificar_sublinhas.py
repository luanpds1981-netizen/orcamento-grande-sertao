"""Classifica os pagamentos de Equipamentos AT em sublinhas e gera ids estáveis.
Rodar depois de extrair_pagamentos.py. Uso: python scripts/classificar_sublinhas.py [pasta_dados]
"""
import sys,os
DADOS = sys.argv[1] if len(sys.argv) > 1 else "dados"
import json,re,hashlib,collections,unicodedata
def sa(s): return unicodedata.normalize('NFD',str(s or '')).encode('ascii','ignore').decode().lower()
REGRAS=[('ICMS Difal',lambda h,f:'difal' in h or 'difal' in f),
 ('Impostos retidos',lambda h,f:re.match(r'(iss|irrf|csll|pis|cofins|inss|pcc)\b',f) or 'retido' in h),
 ('Para-raios',lambda h,f:re.search(r'para[\s-]?raio',h)),
 ('Disjuntor',lambda h,f:'disjunt' in h),
 ('Chave seccionadora',lambda h,f:'seccion' in h or re.search(r'\bchave',h)),
 ('Reator de neutro / bobinas',lambda h,f:'reator' in h or 'bobina' in h or 'bb e rn' in h),
 ('Transformador (TC/TP)',lambda h,f:'transformador' in h or re.search(r'\b(tc|tp|tpc|tcp)\b',h) or 'capacitivo' in h),
 ('Para-raios',lambda h,f:'te connectivity' in f),
 ('Transformador (TC/TP)',lambda h,f:'balteau' in f or 'pfiffner' in f),
 ('Chave seccionadora',lambda h,f:'weg' in f or 'sieyuan' in f)]
def classif(r):
    h,f=sa(r['historico']),sa(r['fornecedor'])
    for nome,fn in REGRAS:
        if fn(h,f): return nome
    return 'Outros / a classificar'
d=json.load(open(os.path.join(DADOS,'pagamentos.json')))
seen=collections.Counter()
for r in d:
    base='|'.join([r['empresa'],r['documento'],r['data'],r['fornecedor'],f"{r['valor']:.2f}"])
    seen[base]+=1
    r['id']=hashlib.sha1(f"{base}|{seen[base]}".encode()).hexdigest()[:12]
    r['sublinha']=classif(r) if r['linha']=='Equipamentos AT' else ''
# contratos: usa a sublinha mais frequente dos outros pagamentos do mesmo contrato
cod=lambda r:(re.search(r'gs(?:i{1,3})-se-for-\d+',sa(r['historico'])) or [None])[0]
maj=collections.defaultdict(collections.Counter)
for r in d:
    if r['linha']=='Equipamentos AT' and r['sublinha'] not in ('Outros / a classificar','ICMS Difal','Impostos retidos') and cod(r): maj[cod(r)][r['sublinha']]+=1
for r in d:
    if r['linha']=='Equipamentos AT' and r['sublinha']=='Outros / a classificar' and cod(r) in maj: r['sublinha']=maj[cod(r)].most_common(1)[0][0]
json.dump(d,open(os.path.join(DADOS,'pagamentos.json'),'w'),ensure_ascii=False)
print('contratos',{k:dict(v) for k,v in maj.items()})
at=[r for r in d if r['linha']=='Equipamentos AT']
c=collections.defaultdict(lambda:[0,0.0])
for r in at: c[(r['empresa'],r['sublinha'])][0]+=1;c[(r['empresa'],r['sublinha'])][1]+=r['valor']
for k in sorted(c): print(k,c[k][0],round(c[k][1],2))
print(len(set(r['id'] for r in d)),len(d))
for r in [r for r in at if r['sublinha']=='Outros / a classificar'][:30]: print(r['empresa'],'|',r['fornecedor'][:28],'|',r['historico'][:90],'|',r['valor'])
