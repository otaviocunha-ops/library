# Direção da cena pré-histórica

## Referências e hierarquia

Floresta tropical úmida, vegetação em diferentes alturas, troncos com casca e musgo, rochas vulcânicas escuras e solo com matéria orgânica. O livro continua sendo um objeto de papel impresso: suas dobras e bordas devem permanecer reconhecíveis.

O livro e o dinossauro são o foco. A vegetação emoldura as laterais; o vulcão ocupa o fundo. A área do título e a silhueta do pop-up precisam permanecer legíveis durante todo o percurso de abertura.

## Contrato de integração

- `prehistoric-vegetation.ts`: `createVegetation(): Group`, solo, plantas e gramíneas.
- `prehistoric-rocks.ts`: `createRocks(): Group` e `createVolcanicRockMaterial(): MeshStandardMaterial`.
- `prehistoric-trees.ts`: `createTrees(): Group`.
- `dinosaur-book.ts`: preservar `createDinosaurBook()` e `update(progress)`.
- Paisagismo integra os grupos em `prehistoric-forest.ts` e ajusta enquadramento/luz em `dinosaur-popup.ts` se necessário.

Solo em y = -1.65. Reservar o corredor central para o livro; distribuir vegetação e pedras em manchas assimétricas. Usar instâncias, geometrias e texturas compartilhadas, geração determinística e renderização sob demanda. Não acrescentar loops contínuos nem pós-processamento pesado.

## Restrição do usuário

Não executar testes no navegador ou mobile. Não apresentar o resultado como visualmente validado.
