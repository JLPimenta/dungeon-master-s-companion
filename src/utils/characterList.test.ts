import { describe, expect, it } from 'vitest';
import type { SheetListItem } from '@/systems/types';
import { ALL_SYSTEMS, DEFAULT_PAGE_SIZE, filterCharacters, hasActiveFilters, paginate, readListParams } from './characterList';

const sheet = (id: string, name: string, cls: string, system: string): SheetListItem => ({
  id, name, level: 1, system, createdAt: '', updatedAt: '',
  card: { details: cls ? [{ kind: 'class', text: cls }, { kind: 'origin', text: 'Bardo' }] : [], stats: [] },
} as unknown as SheetListItem);

const list = [
  sheet('1', 'Thorin', 'Guerreiro', 'dnd5_5e'),
  sheet('2', 'Élora', 'Bruxo — Arquifada', 'dnd5_5e'),
  sheet('3', 'Vanessa', 'Arcanista', 'tormenta20'),
  sheet('4', 'Sem Classe', '', 'dnd5e'),
];

const none = { name: '', className: '', system: ALL_SYSTEMS };
const ids = (filters: Partial<typeof none>) => filterCharacters(list, { ...none, ...filters }).map(c => c.id);

describe('filterCharacters', () => {
  it('sem filtros devolve tudo', () => expect(ids({})).toEqual(['1', '2', '3', '4']));
  it('nome ignora maiúsculas e acentos', () => expect(ids({ name: 'ELORA' })).toEqual(['2']));
  it('classe também encontra a subclasse', () => {
    expect(ids({ className: 'bruxo' })).toEqual(['2']);
    expect(ids({ className: 'arquifada' })).toEqual(['2']);
  });
  it('classe não olha a origem do card', () => expect(ids({ className: 'bardo' })).toEqual([]));
  it('filtra por sistema', () => expect(ids({ system: 'tormenta20' })).toEqual(['3']));
  it('combina os três filtros', () => {
    expect(ids({ name: 'thorin', className: 'guerreiro', system: 'dnd5_5e' })).toEqual(['1']);
    expect(ids({ name: 'thorin', system: 'tormenta20' })).toEqual([]);
  });
  it('espaços nas pontas não contam', () => {
    expect(ids({ name: '  thorin ' })).toEqual(['1']);
    expect(hasActiveFilters({ ...none, name: '   ' })).toBe(false);
  });
});

describe('paginate', () => {
  const items = Array.from({ length: 13 }, (_, i) => i);

  it('corta a página pedida', () => {
    expect(paginate(items, 2, 6)).toEqual({ items: [6, 7, 8, 9, 10, 11], currentPage: 2, totalPages: 3 });
    expect(paginate(items, 3, 6).items).toEqual([12]);
  });
  it('limita a página ao total', () => expect(paginate(items, 99, 6).currentPage).toBe(3));
  it('lista vazia fica na página 1', () => expect(paginate([], 4, 6)).toEqual({ items: [], currentPage: 1, totalPages: 1 }));
});

describe('readListParams', () => {
  it('sem parâmetros usa o padrão', () => {
    expect(readListParams(new URLSearchParams())).toEqual({ filters: none, page: 1, pageSize: DEFAULT_PAGE_SIZE });
  });
  it('lê valores válidos', () => {
    const read = readListParams(new URLSearchParams('nome=a&classe=b&sistema=tormenta20&pagina=2&porPagina=24'));
    expect(read).toEqual({ filters: { name: 'a', className: 'b', system: 'tormenta20' }, page: 2, pageSize: 24 });
  });
  it('ignora valores inválidos', () => {
    const read = readListParams(new URLSearchParams('sistema=xyz&pagina=-1&porPagina=7'));
    expect(read).toEqual({ filters: none, page: 1, pageSize: DEFAULT_PAGE_SIZE });
  });
});
