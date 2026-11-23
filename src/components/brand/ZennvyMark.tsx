import type { SVGProps } from "react";

/**
 * Símbolo Z do ZENNVY (vetorizado a partir da referência visual do projeto:
 * public/brand/zennvy-reference.png). Duas lâminas: barra superior com lâmina
 * curva e barra inferior em arco.
 */
export function ZennvyMark({ title = "ZENNVY", ...props }: SVGProps<SVGSVGElement> & { title?: string }) {
  return (
    <svg viewBox="262 376 730 500" role="img" aria-label={title} fill="currentColor" {...props}>
      <path d="M310 501 L385 410 Q405 386 432 385 L936 385 Q960 388 962 405 Q962 416 954 424 L862 536 Q856 544 850 545 C640 572 450 650 310 776 C420 640 600 550 765 501 Z" />
      <path d="M812 580 C720 665 650 715 586 759 L983 747 L902 846 Q882 868 855 868 L271 868 C390 745 540 640 812 580 Z" />
    </svg>
  );
}
