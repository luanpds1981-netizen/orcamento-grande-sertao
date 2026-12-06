# Orçamento Grande Sertão — Orçado x Incorrido

Dados e código do dashboard de acompanhamento do orçamento das subestações da Grande Sertão I, II e III (GSTE).

O dashboard em uso fica no Claude: https://claude.ai/artifact/RsiHJHMyc3zhX3dERpaDp7

Este repositório guarda uma cópia versionada do que alimenta o painel, para histórico e para refazer a extração a cada atualização.

## Usar online (GitHub Pages)

O arquivo `index.html` na raiz abre o painel fora do Claude: ele lê os arquivos de `dados/` e roda os mesmos scripts de `dashboard/` (via `web/painel-local.js`).

- Na aba **Atualizações**: cadastro de contratos novos e de reduções de orçamento (com motivo), importação da planilha de pagamentos do mês, exportação do previsto mensal por linha e sublinha (Excel) e o histórico de tudo o que foi lançado.
- Atualizações e realocações de sublinha ficam salvas **no navegador** de quem usa. Para levar para outro computador, use **Fazer backup das atualizações** e **Restaurar backup** no topo da página.
- Para testar no computador: `python -m http.server` na pasta do repositório e abra http://localhost:8000 (abrir o arquivo direto com duplo clique não funciona).

## Conteúdo

| Pasta | O que tem |
|---|---|
| `dashboard/` | Código do painel: `index.html` (layout e estilos) e os scripts `gs-core.js` (cálculos), `gs-paineis.js` (abas, gráficos, BID e contratos) e `gs-busca.js` (pesquisa de pagamentos e realocação de sublinhas). Roda dentro do Claude, que fornece os dados e o banco de dados. |
| `dados/orcado_total.csv` | Orçado total por empresa, grupo e linha. |
| `dados/orcado_mensal.csv` | Orçado mês a mês por empresa, grupo e linha. |
| `dados/incorrido.csv` | Incorrido por empresa, grupo, linha e mês. |
| `dados/pagamentos.json` | Lista de pagamentos usada na aba de pesquisa, com a sublinha sugerida para Equipamentos AT. |
| `dados/orcado_mensal_sublinhas.csv` | Orçado mês a mês por empresa, linha e sublinha (aba CAPEX), usado na exportação do previsto. |
| `dados/bid.csv` | BID (orçamento inicial, com Difal) por empresa e linha: Lote 4 = GS I, Lote 6 = GS II, Lote 14 = GS III. |
| `scripts/` | Scripts Python que geram os arquivos de `dados/` a partir das planilhas do P&C. |
| `assets/gste_logo.png` | Logo usada no topo do painel. |
| `planilhas/` | Onde colocar as planilhas do P&C para rodar os scripts. Os arquivos `.xlsx` não vão para o repositório. |

## Linhas do painel

**Equipamentos e serviços:** Equipamentos AT, SPCS e Telecom, Materiais, Reator e transformador, Compensador síncrono (só GS II) e Serviços.
Serviços considera apenas SE_Projeto Básico, SE_Projeto Executivo, SE_Projeto Executivo - Contingências e SE_Estudos Elétricos.

**Engenharia do proprietário:** Lmeng - GD, Lmeng - SE, Fauke, TAF Equipamento, TAF Equip (dez/2026) e Comissionamento (sem atualização).
Na GS I e na GS II, TAF Equipamento corresponde à linha "Fauke TAF" da planilha.

## Metodologia

- **Orçado:** coluna Valor Total da aba CAPEX das planilhas do P&C (Orçamento SE Equipamentos e Serviços e Orçamento Engenharia do Proprietário, versão 2027).
- **Incorrido de equipamentos e serviços:** pagamentos da aba Movimentação Financeira / Movimentação Caixa, somados por mês de pagamento.
- **Incorrido de engenharia do proprietário:** meses já realizados da aba CAPEX de cada linha, porque a movimentação não separa os pagamentos por fornecedor.
- **Contratos novos:** cadastrados no próprio painel; somam ao orçado total e os marcos de pagamento entram na curva mensal. Ficam no banco de dados do painel no Claude, não neste repositório.
- **Saldo a pagar** = orçado total (com contratos novos) − incorrido.
- **Saldo vs BID** = BID − orçado atual. No BID, Serviços = Projeto Básico e Executivo + Estudos Elétricos; Reator e transformador = Reator.
- **Sublinhas de Equipamentos AT** (pesquisa): sugeridas pelo histórico, fornecedor e contrato de cada pagamento (`scripts/classificar_sublinhas.py`). Realocações feitas no painel ficam no banco de dados do painel.

## Atualização mensal

1. Coloque as seis planilhas do P&C em `planilhas/`, com os nomes no padrão `PL-GS_I-Orçamento_SE_Equipamentos_e_Serviços-2027_SE.xlsx` e `PL-GS_I-Orçamento_Engenharia_do_Proprietário-2027_SE.xlsx` (idem para GS_II e GS_III).
2. Rode, informando o último mês fechado:

   ```bash
   pip install openpyxl
   ULTIMO_MES=2026-11 python scripts/extrair_orcado_incorrido.py planilhas dados
   python scripts/extrair_pagamentos.py planilhas dados
   python scripts/classificar_sublinhas.py dados
   python scripts/extrair_orcado_sublinhas.py planilhas dados
   ```

   O BID muda só se houver nova versão: `python scripts/extrair_bid.py planilhas/BID_-_Capex_SE.xlsx dados`.

3. Faça commit dos arquivos de `dados/` e envie os novos arquivos para o painel no Claude.

Base atual: pagamentos até 30/10/2026.
