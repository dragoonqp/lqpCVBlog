---
name: preserve-pdf-paste-linebreaks
description: Restaurar quebras de linha estruturais ao colar texto de PDF nos campos multilinha.
alwaysApply: true
---

# Spec — Preservar quebras de linha ao colar PDF

> **Fonte da verdade.** Status: implementado

## Resumo

Ao colar texto de PDF nos campos multilinha do gerenciador, preservar espaços, tabs,
linhas em branco e caracteres de lista, normalizando quebras de linha e separando itens
numerados que o PDF entregou no mesmo parágrafo.

## Critérios de aceite

### AC-1: Normalizar representações de quebra

- **Dado** texto copiado com `CRLF`, `CR`, `U+2028` ou `U+2029`
- **Quando** ele é colado em um campo multilinha
- **Então** todas essas representações são convertidas para `LF` sem perder o conteúdo

### AC-2: Preservar formatação textual existente

- **Dado** texto com Espaços, Tabs, linhas em branco e caracteres de lista como `•` ou `-`
- **Quando** ele é colado
- **Então** esses caracteres permanecem exatamente no texto salvo

### AC-3: Separar itens numerados fundidos pelo PDF

- **Dado** um parágrafo como
  `1. First item. 2. Second item. 3. Third item.`
- **Quando** ele é colado
- **Então** os marcadores `2.` e `3.` começam novas linhas

### AC-4: Não transformar números comuns em listas

- **Dado** texto sem um marcador numerado após pontuação de fim de frase
- **Quando** ele é colado
- **Então** números, versões e decimais permanecem na mesma linha

## Casos de borda e erros

- Conteúdo que não é texto não deve ter o comportamento nativo de colagem bloqueado.
- Texto colado no meio de uma seleção deve substituir somente o trecho selecionado.
- Um texto com apenas um item numerado não precisa ganhar uma linha adicional.

## Fora de escopo

- Reconstruir quebras visuais de PDF que não existem no texto ou HTML copiado.
- Criar caracteres de lista que o PDF não copiou.
- Preservar negrito, cores, links, tabelas ou outras formatações ricas.
