# MORA — Gestor Completo de Casa & Inventário Doméstico

Aplicação web em **React 19 + TypeScript + Tailwind CSS v4 + Three.js + Recharts + Framer Motion** com estética **Liquid Glass / Glassmorphism** (modos **Glass Claro** e **Glass Escuro** + cor de destaque dinâmica) para controle completo das finanças, cartões, parcelamentos, wishlist 3D e inventário de produtos da casa.

## Funcionalidades

- **Dashboard Inicial**: Hero com vinheta 3D interativa da sala (adaptada à cor de destaque), 4 KPIs principais, **Vitrine 3D da Casa** com palco de destaque automático (10s com pausa no hover), cartões de crédito realistas (Nubank e Banco do Brasil), gráficos interativos (Donut ao vivo, Linhas orgânicas com degradê e Barras por loja/prioridade), histórico recente e distribuição por cômodos.
- **38 Blocos 3D Customizáveis**: Modelos 3D interativos em 360° (cozinha, sala, quarto, escritório, iluminação, decoração e lavanderia) com **personalização de cores por camadas** individuais de cada móvel.
- **Planilha & Histórico (`Livro Caixa`)**: Tabela completa com filtros instantâneos, alternância rápida de status, edição/exclusão e exportação para **CSV**.
- **Parcelamentos & Faturas**: Controle de compras parceladas com barra segmentada, baixa rápida de parcelas e projeção futura de 8 meses.
- **Wishlist da Casa**: Lista de desejos com valor PIX vs. prazo, links diretos, logos de lojas (com cadastro de lojas personalizadas + upload de logo) e conversão em compra/parcelamento em 1 clique.
- **Gerência de Produtos**: Ficha técnica completa com nota fiscal, número de série, cálculo automático de garantia e sincronização financeira.
- **Persistência Local Automática**: Salvamento automático em segundo plano em `data/casa-db.json` (ignorado no Git para sua privacidade) + IndexedDB + `localStorage` e exportação de backup JSON.

## Como rodar localmente

```bash
npm install
npm run dev
```

Build de produção:

```bash
npm run build
```
