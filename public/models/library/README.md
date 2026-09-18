# Fólio · biblioteca 3D

Componentes Blender separados, modelados a partir da referência fornecida:

- `rug.blend` / `rug.glb`: tapete persa com textura de cor gerada a partir da referência, relevo e rugosidade de lã; franjas geométricas.
- `seating.blend` / `seating.glb`: poltrona de tecido xadrez e sofá, com costuras, almofadas e mapas de trama.
- `bookcases.blend` / `bookcases.glb`: marcenaria, 31 edições do catálogo com artes de frente/verso/lombada e encadernações decorativas distintas. Os volumes de preenchimento não representam novas edições comerciais da Amazon.
- `window.blend` / `window.glb`: caixilho de madeira e ferragens. A vegetação é geometria 3D animada em `src/scripts/library-exterior.ts`.
- `room-shell.blend` / `room-shell.glb`: teto, vigas, vitral, banco, mesa e luminária de leitura.

Texturas de madeira: ambientCG Wood049, CC0. Tecidos e folhagem usam mapas procedurais; capas de livros preservam os créditos do catálogo existente. Cada `.blend` inclui suas texturas.

O site carrega as versões `*-web.glb`, geradas por `scripts/optimize-library-glb.mjs`; os arquivos originais permanecem para edição. A montagem, iluminação e cortinas ficam em `src/scripts/midnight-library.ts`.

As 15 novas edições e suas fontes Amazon estão em `src/data/shelf-additions.json`. A reconstrução é reproduzível com `node scripts/build-extra-books.cjs`; os mapas de bump/foil são aproximações artísticas, não medições do exemplar físico.
