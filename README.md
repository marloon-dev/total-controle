# Total Controle

Gestão de pedidos (orçamentos, ordens de serviço, recibos), receitas, despesas, finanças, agenda, clientes, fornecedores, stock e serviços — padrão de Portugal (pt-PT, €, IVA, NIF, código postal 0000-000).

## Correr

Não precisa de instalação nem de build. Basta servir a pasta:

```sh
python3 -m http.server 8765
```

e abrir http://127.0.0.1:8765. Também se instala como app (PWA) no computador e no telemóvel, e funciona offline.

## Estrutura

- `js/db.js` — camada de dados (hoje `localStorage`; preparada para trocar por Supabase)
- `js/fmt.js` — formatação pt-PT, validação de NIF, períodos
- `js/ui.js` — componentes (painéis, diálogos, menus, tabelas)
- `js/comum.js` — peças partilhadas (itens com IVA, seletores, anexos, totais)
- `js/docs.js` — documentos em PDF (orçamento, OS, recibo com valor por extenso, relatórios)
- `js/charts.js` — gráficos SVG
- `js/pages/*` — uma página por menu

Os documentos gerados **não são faturas**: em Portugal, a emissão de faturas exige software certificado pela AT.
