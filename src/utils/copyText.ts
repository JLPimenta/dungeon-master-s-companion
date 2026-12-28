/** Copia um texto, também onde `navigator.clipboard` não existe (fora de contexto seguro). */
export async function copyText(text: string): Promise<void> {
  if (navigator.clipboard) return navigator.clipboard.writeText(text);

  const field = document.createElement('textarea');
  field.value = text;
  field.readOnly = true;
  field.style.cssText = 'position:fixed;top:0;opacity:0';
  // Dentro do diálogo aberto, se houver: o foco dele não deixa selecionar algo de fora.
  const parent = document.querySelector('[role="dialog"][data-state="open"]') ?? document.body;
  const focused = document.activeElement as HTMLElement | null;
  parent.appendChild(field);
  field.select();
  const copied = document.execCommand('copy');
  field.remove();
  focused?.focus?.();
  if (!copied) throw new Error('Não foi possível copiar.');
}
