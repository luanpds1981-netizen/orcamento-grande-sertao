# Orçamento Grande Sertão — Orçado x Incorrido

Dados e código do dashboard de acompanhamento do orçamento das subestações da Grande Sertão I, II e III (GSTE).

O dashboard em uso fica no Claude: https://claude.ai/artifact/RsiHJHMyc3zhX3dERpaDp7

Este repositório guarda uma cópia versionada do que alimenta o painel, para histórico e para refazer a extração a cada atualização.

## Conteúdo

| Pasta | O que tem |
|---|---|
| `dashboard/index.html` | Código da página do painel (abas, indicadores, tabelas, curvas, cadastro de contratos e pesquisa de pagamentos). Roda dentro do Claude, que fornece os dados e o banco de dados dos contratos. |
| `dados/orcado_total.csv` | Orçado total por empresa, grupo e linha. |
| `dados/orcado_mensal.csv` | Orçado mês a mês por empresa, grupo e linha. |
| `dados/incorrido.csv` | Incorrido por empresa, grupo, linha e mês. |
| `dados/pagamentos.json` | Lista de pagamentos usada na aba de pesquisa. |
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

## Atualização mensal

1. Coloque as seis planilhas do P&C em `planilhas/`, com os nomes no padrão `PL-GS_I-Orçamento_SE_Equipamentos_e_Serviços-2027_SE.xlsx` e `PL-GS_I-Orçamento_Engenharia_do_Proprietário-2027_SE.xlsx` (idem para GS_II e GS_III).
2. Rode, informando o último mês fechado:

   ```bash
   pip install openpyxl
   ULTIMO_MES=2026-11 python scripts/extrair_orcado_incorrido.py planilhas dados
   python scripts/extrair_pagamentos.py planilhas dados
   ```

3. Faça commit dos arquivos de `dados/` e envie os novos arquivos para o painel no Claude.

Base atual: pagamentos até 30/10/2026.
