import { AVAILABLE_SYSTEMS, findSystem } from '@/systems/registry';
import type { CharacterCardData, SheetListItem } from '@/systems/types';

/** Múltiplos de 2 e 3, para não sobrar buraco na última linha da grade. */
export const PAGE_SIZE_OPTIONS = [6, 12, 24, 48] as const;
export const DEFAULT_PAGE_SIZE = 12;

export const ALL_SYSTEMS = 'todos';

export interface CharacterFilters {
  name: string;
  className: string;
  system: string;
}

/** O card vem do servidor; sem ele (modo local), é calculado pelo sistema da ficha. */
export function getCharacterCard(character: SheetListItem): CharacterCardData | undefined {
  return character.card ?? findSystem(character)?.buildCard(character as never);
}

/** Busca sem diferenciar maiúsculas nem acentos: "mago" encontra "Mágo". */
function normalize(text: string): string {
  return text.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
}

/** Texto de classe do card, com a subclasse quando houver ("Bruxo — Arquifada"). */
function classTextOf(character: SheetListItem): string {
  return getCharacterCard(character)?.details.find(detail => detail.kind === 'class')?.text ?? '';
}

export function filterCharacters(characters: SheetListItem[], filters: CharacterFilters): SheetListItem[] {
  const name = normalize(filters.name);
  const className = normalize(filters.className);

  return characters.filter(character =>
    (!name || normalize(character.name ?? '').includes(name)) &&
    (!className || normalize(classTextOf(character)).includes(className)) &&
    (filters.system === ALL_SYSTEMS || findSystem(character)?.id === filters.system),
  );
}

export function hasActiveFilters(filters: CharacterFilters): boolean {
  return !!filters.name.trim() || !!filters.className.trim() || filters.system !== ALL_SYSTEMS;
}

/** Fichas da página pedida. A página é limitada ao total, o que cobre excluir a última ficha da última página. */
export function paginate<T>(items: T[], page: number, pageSize: number) {
  const totalPages = Math.max(1, Math.ceil(items.length / pageSize));
  const currentPage = Math.min(Math.max(1, page), totalPages);
  const start = (currentPage - 1) * pageSize;
  return { items: items.slice(start, start + pageSize), currentPage, totalPages };
}

/** Lê os filtros da URL, ignorando valores inválidos (link antigo ou editado à mão). */
export function readListParams(params: URLSearchParams) {
  const system = params.get('sistema') ?? ALL_SYSTEMS;
  const pageSize = Number(params.get('porPagina'));
  const page = Number(params.get('pagina'));

  return {
    filters: {
      name: params.get('nome') ?? '',
      className: params.get('classe') ?? '',
      system: AVAILABLE_SYSTEMS.some(s => s.id === system) ? system : ALL_SYSTEMS,
    } as CharacterFilters,
    page: Number.isInteger(page) && page > 0 ? page : 1,
    pageSize: (PAGE_SIZE_OPTIONS as readonly number[]).includes(pageSize) ? pageSize : DEFAULT_PAGE_SIZE,
  };
}
