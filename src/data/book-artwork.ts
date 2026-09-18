import additions from './shelf-additions.json';
// Original edition artwork. Coordinates refer to the Amazon photographs, not recreated lettering.
export type Artwork={front:string;back?:string;backCrop?:number[];spine?:{file:string;quad:number[][]};note?:string};
export const artwork:Record<string,Artwork>={
  ...Object.fromEntries(additions.map(book=>[book.id,{front:`${book.id}-front.jpg`,back:`${book.id}-back.jpg`,spine:{file:`${book.id}-spine.jpg`,quad:[[0,0],[1,0],[1,1],[0,1]]},note:book.finishNote}])),
  'duna':{front:'duna-MAIN.jpg',back:'duna-BACK.jpg',spine:{file:'duna-FRNT.jpg',quad:[[.259,.139],[.315,.124],[.315,.873],[.259,.858]]}},
  'hobbit':{front:'hobbit-MAIN.jpg',back:'hobbit-IN03.jpg',spine:{file:'hobbit-IN01.jpg',quad:[[.238,.053],[.326,.034],[.327,.976],[.242,.937]]}},
  'meia-noite':{front:'meia-noite-MAIN.jpg',back:'meia-noite-BACK.jpg',spine:{file:'meia-noite-FRNT.jpg',quad:[[.199,.034],[.234,.018],[.234,.983],[.199,.968]]},note:'Lombada extraída da foto promocional: iluminação escura e verniz fosforescente preservados.'},
  'pequeno-principe':{front:'pequeno-principe-MAIN.jpg',back:'pequeno-principe-BACK.jpg',spine:{file:'pequeno-principe-IN02.jpg',quad:[[.707,.01],[.727,.016],[.721,.966],[.698,.971]]},note:'Lombada estreita extraída da foto em perspectiva; resolução limitada pela fotografia.'},
  'avesso':{front:'avesso-MAIN.jpg',back:'avesso-BACK.jpg',backCrop:[.173,0,.654,1],spine:{file:'avesso-IN01.jpg',quad:[[.265,.083],[.287,.075],[.287,.821],[.265,.815]]},note:'Contracapa: Mega Livros. Lombada: fotografia da Amazon.'},
  '1984':{front:'1984-MAIN.jpg',back:'1984-BACK.jpg',spine:{file:'1984-SPINE.jpg',quad:[[.062,.607],[.059,.524],[.886,.537],[.874,.614]]},note:'Lombada extraída de fotografia de exemplar físico: pequenas marcas de uso preservadas.'},
};
