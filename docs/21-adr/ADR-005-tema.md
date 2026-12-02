# ADR-005 — Tema BLOOM sobre o Strato sem quebrar o dark mode nativo

> **Errata (0.7.0, 2026-12-02).** A cebola saiu da tela: o roxo de marca volta a ficar restrito ao ícone, à marca e ao loader.

> **Errata (0.6.0, 2026-12-02).** O roxo de marca também preenche a cebola da tela (peça de marca e navegação); status continua em tokens Strato. Ver `specs/ui-redesign-v2.md` §9.3.

> **Errata (0.5.1, 2026-12-02).** O app passa a ler o tema por `useCurrentTheme()` do Strato (antes seguia o tema do sistema operacional) e a usar os tokens de `@dynatrace/strato-design-tokens` para texto, borda e status. Os tokens BLOOM ficam restritos à cor de marca (ícone, mark e loader). Ver `specs/ui-redesign.md` §4.

**Status:** aceito · 2026-07-29

## Contexto
O BLOOM tem 11 tokens de cor próprios em light e dark. O Dynatrace controla o tema da plataforma, e
o usuário alterna no chrome — fora do app. A Regra 1.3.6 diz que o app é **só a área de conteúdo**:
não recriar navegação nem forçar tema próprio sobre o Strato.

## Decisão
**Tokens BLOOM como CSS custom properties num escopo do app, derivados do tema do Strato — nunca
sobrescrevendo tokens do Strato.**

```
<raiz do app>
  data-bloom-theme = "light" | "dark"     ← lido do contexto de tema do Strato
  --bloom-bg, --bloom-surface, ...        ← definidos por [data-bloom-theme]
```

Três regras:
1. **Fonte da verdade é o Strato.** O app *observa* o tema, nunca o define. Sem toggle próprio.
2. **Nenhum token do Strato é redefinido.** Os tokens BLOOM vivem no namespace `--bloom-*` e são
   aplicados só em superfícies do BLOOM (gauge, Layer View, cards de score).
3. **Componentes estruturais usam o Strato puro** — botão, tabela, layout. A marca aparece na
   identidade visual, não em reimplementar o design system.

## Alternativa rejeitada: ThemeProvider próprio envolvendo o app
Daria controle total e quebraria a alternância nativa: o usuário troca o tema da plataforma e o
BLOOM ficaria fora de sincronia. Além de violar a Regra 1.3.6.

## Alternativa rejeitada: sobrescrever os tokens do Strato
Vazaria estilo BLOOM para componentes de plataforma e quebraria em cada upgrade do Strato.

## Consequências
- Alternar o tema no chrome do Dynatrace troca o BLOOM junto, sem código de sincronização.
- **No dark, elevar a superfície em vez de somar sombra**: `--bloom-surface` → `--bloom-surface-raised`.
- Contraste AA verificado nos 11 tokens, nos dois modos (critério S-09).
- Os nomes exatos do contexto de tema do Strato **ainda não estão verificados** — o App Toolkit não
  está instalado (DEC-029). Confirmar no Slice 0 e corrigir este ADR se divergir.
