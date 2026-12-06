// Mede a largura de um elemento e avisa quando ela muda.
//
// Os gráficos usam isto para desenhar o SVG no tamanho real da tela, em vez
// de esticar um desenho fixo. Esticar (viewBox) encolhe as letras junto, e no
// celular o texto do eixo ficaria abaixo do mínimo do RNF-01.
//
//   const [ref, largura] = useLargura();
//   <div ref={ref}> ... desenha com largura ... </div>
import { useEffect, useRef, useState } from 'react';

export default function useLargura(inicial = 640) {
  const ref = useRef(null);
  const [largura, setLargura] = useState(inicial);

  useEffect(() => {
    const elemento = ref.current;
    if (!elemento) return undefined;

    // ResizeObserver avisa sempre que o elemento muda de tamanho: girar o
    // celular, abrir o menu, redimensionar a janela.
    const observador = new ResizeObserver(([entrada]) => {
      setLargura(Math.floor(entrada.contentRect.width));
    });
    observador.observe(elemento);

    return () => observador.disconnect();
  }, []);

  return [ref, largura];
}
