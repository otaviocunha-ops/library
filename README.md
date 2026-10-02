# Fólio — livraria editorial em Astro

A página inicial agora apresenta a livraria Fólio, com seis livros reais, renders de produto em 4K e uma seção que incorpora o GlassBook existente. A demonstração anterior foi preservada em `/component/`.

## Página e interações


- `src/pages/index.astro`: página editorial, galerias, catálogo, experiência de folhear, dúvidas e detalhes das edições.
- `src/styles/storefront.css`: composição responsiva, navegação fixa, estados, animações e movimento reduzido.
- `src/scripts/storefront.ts`: busca por título/autor, filtros por gênero, lista de leitura em localStorage, diálogos, menu móvel, galerias e cenas de rolagem.
- `src/data/books.ts`: seleção, apresentação editorial e links das edições na Amazon. Não há preços ou disponibilidade inventados, checkout próprio ou cadastro.

A lista é local ao navegador. Se a persistência estiver bloqueada, o usuário recebe um aviso e pode continuar usando a lista durante a visita. A seção de folhear contém apresentações originais da curadoria, não trechos ou páginas internas dos livros.

## Referência e movimento

### Livros interativos na abertura

`InteractiveBooks.astro` substitui o render estático da abertura por três modelos em WebGL. O render original permanece como imagem inicial e alternativa caso o 3D não esteja disponível. Selecione pelo próprio objeto ou pelo título, arraste para girar, use os controles de aproximação e abra a capa articulada. O botão de detalhes acompanha a seleção e abre o diálogo da edição correspondente.

- `src/scripts/interactive-books.ts`: seleção por raycasting, gestos, teclado, suavização do movimento e descarte dos recursos.
- `public/models/folio-interactive.glb`: os três livros com texturas originais e pivôs de capa.
- `models/folio-interactive.blend`: fonte editável com as capas articuladas.
- `scripts/export-interactive-books.blender.py`: exportação a partir do estúdio existente; comando `npm run model:interactive-books`.

No canvas, setas giram o livro, Enter ou espaço abrem a capa, `+`/`-` ajustam a aproximação e Home restaura a composição. No celular, o arraste horizontal gira e o movimento vertical mantém a rolagem da página. A abertura mostra uma folha de apresentação editorial da Fólio, não uma página interna original da edição. O verso e a encadernação são representações de apresentação.

O carregamento começa perto da área visível; a renderização para quando o movimento termina ou a seção sai da tela. Movimento reduzido aplica as mudanças sem interpolação. A experiência GlassBook na seção de folhear permanece separada e mantém seu efeito óptico.

Referência consultada: [iPhone Duo — Apple](https://www.apple.com/iphone-duo/), incluindo seus estilos e script públicos de apresentação. Foram adaptados os tipos de movimento identificados na página: `StaggeredFadeIn`, galerias horizontais, navegação local fixa, cenas de produto acompanhando a rolagem e alternância de textos. A implementação usa IntersectionObserver, CSS e requestAnimationFrame agendado por eventos; não carrega o código proprietário da Apple. Não é uma reprodução integral de todas as animações do site de referência.

O livro articulado mantém o material óptico do Solo e a deformação flexível já existentes. A encadernação continua com a borda fina. O carrossel anterior está separado da nova composição editorial.

## Capas reais e renders em 4K

As capas foram obtidas das páginas das edições na Amazon. Fontes, URLs originais e dimensões nativas estão em `public/covers/sources.json`. Os arquivos originais têm entre 2.144 e 2.560 pixels de altura. Não foram redesenhados por IA nem apresentados como fotografias nativas em 4K.

- `models/folio-studio.blend`: estúdio editável com livros modelados e capas reais como texturas.
- `scripts/render-folio.blender.py`: renderização; execute `npm run render:folio` (Blender e Python com Pillow).
- `public/books/*-4k.webp`: seis renders de produto em 2.560 × 3.840 e uma composição de abertura em 3.840 × 2.400.
- `scripts/prepare-folio-images.py`: versões WebP de 600 e 1.200 pixels, sem reaplicar o gerenciamento de cor do Blender.

4K descreve a resolução final dos renders. A definição da arte impressa é limitada pela imagem original. Espessura, encadernação e iluminação são representações de apresentação, não uma reprodução técnica certificada de cada edição. A página utiliza arquivos locais e imagens responsivas; não depende de hotlink das capas.

Nenhum teste, build ou inspeção da aplicação no navegador foi executado, conforme a preferência do usuário. Os renders e a exportação dos modelos foram concluídos no Blender; a conferência visual e funcional da página no navegador permanece pendente.

---

# GlassBook — livro com páginas de vidro

Componente Astro para navegar por uma sequência de conteúdos com viradas de página 3D. O eixo é vertical e central: a folha sai da direita e termina à esquerda, revelando a composição seguinte. A demonstração tem quatro páginas e permite avançar e voltar.

```astro
---
import GlassBook from '../components/GlassBook.astro';
---
<GlassBook duration={1600} blur={30} aspectRatio="16 / 10">
  <article style="width:100%;height:100%">Primeira composição</article>
  <article style="width:100%;height:100%">Segunda composição</article>
  <article style="width:100%;height:100%">Terceira composição</article>
</GlassBook>
```

Cada filho direto é uma composição aberta, ocupando a área inteira do livro. A virada usa a metade direita da composição atual na frente da folha, a metade esquerda da próxima no verso, e a próxima metade direita sob a folha. Os conteúdos originais são movidos entre os slots, preservando listeners e valores dos campos. Botões navegam na sequência; o slider percorre a virada atual. Arrastar para a direita no início de uma página volta à anterior.

## Modelo atual

- `models/glass-book-bound.blend`: livro encadernado editável no Blender, com animação de uma virada e estúdio de iluminação.
- `public/models/glass-book-bound.glb`: modelo usado pelo componente, incluindo mapas de cor e normal do tecido.
- `scripts/model-bound-book.blender.py`: geração do modelo; execute `npm run model:bound-book`.
- `renders/glass-book-bound.png`: imagem do objeto no Blender. Mostra a encadernação com material de referência nas páginas, sem reproduzir o shader web.

O modelo tem duas capas duras revestidas de tecido grafite, quinas arredondadas, guardas de papel, 76 folhas de papel marfim distribuídas em dois blocos, lombada curva com encadernação em linho, cabeceados de fio e marcador de cetim. As folhas de papel têm espessura e pequenos deslocamentos nas bordas. As peças estáticas que compartilham material são agrupadas na exportação para reduzir chamadas de desenho.

As superfícies de conteúdo (`LeftPage`, `RightPage`) e a folha articulada (`TurnLeaf`) com frente e verso (`LeafFront`, `LeafBack`) mantêm o contorno, a orientação dos UVs e os nomes anteriores. A espessura de vidro é de 0,0008 para largura total 1. A encadernação fica abaixo dessas superfícies. Não há segmentos metálicos de dobradiça nem moldura de telefone. O livro de vidro anterior foi preservado em `models/glass-book.blend` e `public/models/glass-book.glb`.

## Flexibilidade da folha

A folha móvel tem uma malha subdividida em 48 colunas, com linhas adicionais nos cantos arredondados. `src/scripts/flexible-leaf.ts` curva suas duas faces e sua borda fina juntas, mantendo a lombada presa. Cada faixa horizontal acompanha um arco que conserva seu comprimento; a curvatura um pouco maior perto do canto superior faz esse canto acompanhar a virada com um pequeno atraso. A folha recupera exatamente a forma plana nos dois extremos.

A deformação depende apenas do progresso, funcionando também ao voltar ou arrastar o slider. Não adiciona animação contínua quando o livro está parado. O material óptico do Solo — refração, desfoque e escurecimento — permanece inalterado. A fonte Blender inclui uma prévia animada dessa flexão; o GLB contém a malha em repouso e o componente calcula a deformação durante a interação.

## Glass reveal e correções

A folha usa uma adaptação da projeção e do material óptico do [Solo](https://solo.aauburn.com/): a imagem se estira dentro do vidro, o desfoque aumenta com o ângulo e com a distância da lombada, e a borda externa escurece com um reflexo discreto. O efeito atinge a maior intensidade quando a folha passa por 90 graus e desaparece quando ela termina a virada. A frente usa a composição atual; o verso usa a seguinte. As páginas paradas permanecem estáveis e a próxima página é descoberta pelo movimento da folha.

O desfoque interpola três níveis gaussianos pré-calculados por composição, mais a textura nítida. Esses níveis são gerados somente ao atualizar as capturas. O parâmetro `blur` define a intensidade máxima em pixels CSS. A projeção óptica acontece no material da malha 3D; a geometria continua responsável pela virada de livro.

As texturas de canvas usam `flipY=false`, compatível com os UVs exportados pelo Blender em glTF. A captura da composição usa recorte retangular sem arredondamento incorporado à textura. Os cantos pertencem à geometria. A projeção tem margens ópticas suaves no topo e na base, inspiradas no Solo, para absorver a imagem projetada além de seus limites sem formar uma moldura rígida.

## Integração

`FoldTransition.astro` continua disponível como motor de uma única virada entre os slots `from` e `to`. `FoldCarousel.astro` preserva a integração anterior com dois conteúdos. O exemplo principal agora usa `GlassBook.astro`.

```js
await customElements.whenDefined('fold-transition');
const fold = document.querySelector('fold-transition');
fold.setProgress(.5); // folha a 90 graus
await fold.animateTo(1); // termina a virada a 180 graus
await fold.refresh(); // atualiza as texturas
```

O livro gerencia automaticamente os pares e o progresso do motor; ao usar `GlassBook`, controle a navegação com seus botões ou pelo método `go(index)` do elemento `glass-book` (índice começando em zero; navegação adjacente).

Props: `duration`, `blur`, `aspectRatio`, `label`. O motor também aceita `progress`, `interactive` e `class`. Eventos `foldchange` e `foldcomplete` informam `detail.progress` e `detail.angle`. `foldrendererror` ativa o modo simplificado e mostra um aviso no livro.

## Limites e acessibilidade

A rasterização dos slots acontece localmente com `html-to-image`. Durante a virada, vídeos, canvas e animações dentro de uma página aparecem como quadros estáticos; `refresh()` refaz a captura. Imagens e fontes externas precisam permitir CORS. Iframes e alguns conteúdos com Shadow DOM não são reproduzidos na textura.

Nos extremos, o HTML original assume a interação. Durante a virada, as cópias visuais não recebem foco. Movimento reduzido faz a navegação imediatamente. O renderizador desenha quando há alterações, limita DPR a 2 e descarta recursos da GPU ao desmontar.

Nenhum teste, build ou inspeção do app no navegador foi executado nesta revisão, conforme solicitado. O Blender foi usado para produzir os arquivos do modelo; a revisão visual no navegador continua pendente.

### Harry Potter — edição MinaLima

A seção `#folhear` usa um único GlassBook para a capa e as sete duplas fornecidas pelo usuário. A capa ocupa a primeira posição da sequência. Clicar nela, arrastar ou usar “Abrir livro” gira a mesma folha 3D com o shader de vidro e revela a primeira dupla. A encadernação vermelha acompanha a abertura no mesmo modelo e a câmera mantém a escala das páginas. Voltar da primeira dupla fecha a capa pelo movimento inverso.

A capa está em `public/covers/harry-potter-minalima.png`; as duplas, em `public/books/harry-potter/spread-01.png` até `spread-07.png`. Os arquivos não foram recortados. A proporção 1966 × 1478 preserva as páginas completas. Sem WebGL, o conteúdo e os controles continuam acessíveis pela alternativa sem dobra. Nenhuma página foi extraída de um site externo.

### Acabamentos das capas 3D

`src/scripts/cover-finish.ts` cria mapas de normais e um mapa combinado de verniz, rugosidade e metalização a partir da arte carregada. Os arquivos originais permanecem intactos. Os acabamentos são uma direção de arte inspirada na referência https://press.stripe.com/maintenance-part-one, e não medições dos materiais das edições físicas.

O Harry Potter recebe dourado seletivo nos ornamentos e letras, com granulação de tecido nas áreas vermelhas. Biblioteca da Meia-Noite e O Hobbit recebem verniz seletivo; Duna recebe acabamento perolado no título. O relevo é feito por normais, mantendo a geometria e a silhueta do livro. A iluminação reage ao movimento do ponteiro e à rotação dos livros. No leitor unificado, o mesmo material continua na capa durante a abertura com o shader de vidro. As miniaturas já renderizadas do catálogo são imagens estáticas; este acabamento atua nos visualizadores 3D.

### Parallax da hero

A hero usa `<InteractiveBooks parallax />`: sem seleção, arrasto ou abertura por clique nos livros. O movimento do mouse sobre a hero controla uma câmera em perspectiva, inclinações e deslocamentos diferentes para o livro da frente e os de trás, além da iluminação. O movimento desacelera ao parar e retorna à composição inicial ao sair. Em telas de toque e com movimento reduzido, a composição fica estática. O leitor Harry Potter mantém seus próprios controles de folhear.
# library
# library
