/** Valida GTIN-8/12/13/14 (EAN/UPC) pelo dígito verificador GS1. */
export function isValidGtin(code: string): boolean {
  if (!/^\d{8}$|^\d{12,14}$/.test(code)) return false;
  const digits = code.split("").map(Number);
  const check = digits.pop()!;
  let sum = 0;
  digits.reverse().forEach((d, i) => { sum += d * (i % 2 === 0 ? 3 : 1); });
  return (10 - (sum % 10)) % 10 === check;
}

/** Normaliza para o que o usuário/scanner digitou: só dígitos; UPC-A (12) vira EAN-13 com zero à esquerda. */
export function normalizeBarcode(input: string): string | null {
  const d = input.replace(/\D/g, "");
  if (d.length === 12) return `0${d}`;
  return /^\d{8}$|^\d{13,14}$/.test(d) ? d : null;
}

/** Prefixos GS1 Brasil: 789 e 790. */
export const isBrazilianGtin = (code: string): boolean => /^(789|790)/.test(code.padStart(13, "0"));
