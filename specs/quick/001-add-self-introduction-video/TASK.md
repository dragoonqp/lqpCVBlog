---
name: quick-task-001-add-self-introduction-video
description: Publicar o vídeo de apresentação em /selfIntroduction.mp4.
alwaysApply: false
---

# Quick Task — 001-add-self-introduction-video

- **O quê:** publicar `K:\self-introduction.mp4` como arquivo estático em `/selfIntroduction.mp4`.
- **Por quê / origem:** pedido do usuário para disponibilizar o vídeo de apresentação no projeto.
- **Tier:** trivial — um recurso estático, sem mudança de domínio, API ou comportamento de UI.
- **Passos:**
  - [x] copiar o vídeo para `public/selfIntroduction.mp4`, preservando seu conteúdo;
  - [x] provar que o caminho público aponta para um arquivo MP4 válido;
  - [x] registrar o gate e atualizar `docs/STATE.md`.
- **Gate:** `node --test tests/public-video-asset.test.cjs`

## Contrato resumido

- **AC-1:** dado o deployment Next.js, ao solicitar `/selfIntroduction.mp4`, o arquivo
  `public/selfIntroduction.mp4` deve existir e ser um MP4 válido.
- **AC-2:** o arquivo publicado deve representar exatamente o vídeo de origem, identificado pelo
  SHA-256 `B7699BE1EA86C774E6FF56CD7916F82222C3E75848F162B4B87383EE8F6A72EE`.

## Fora de escopo

- Incorporar o vídeo na página inicial ou criar player.
- Converter, comprimir ou alterar o conteúdo do vídeo.
- Criar uma rota `/selfIntroduction.map4`.
