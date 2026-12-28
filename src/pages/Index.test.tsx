import { fireEvent, render, screen, within } from '@testing-library/react';
import { MemoryRouter, useLocation } from 'react-router-dom';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import type { SheetListItem } from '@/systems/types';
import Index from './Index';

globalThis.ResizeObserver ??= class { observe() {} unobserve() {} disconnect() {} } as unknown as typeof ResizeObserver;

let characters: SheetListItem[] = [];

vi.mock('@/hooks/useCharacters', () => ({
  useCharacters: () => ({ data: characters, isLoading: false }),
  useCreateCharacter: () => ({ mutateAsync: vi.fn(), isPending: false }),
  useDeleteCharacter: () => ({ mutateAsync: vi.fn(), isPending: false }),
}));
vi.mock('@/components/AppHeader', () => ({ AppHeader: () => null }));

const make = (i: number, cls = 'Guerreiro', system = 'dnd5_5e') => ({
  id: String(i), name: `Herói ${String(i).padStart(2, '0')}`, level: 1, system, createdAt: '', updatedAt: '',
  card: { details: [{ kind: 'class', text: cls }], stats: [] },
}) as unknown as SheetListItem;

function Where() {
  return <span data-testid="url">{useLocation().search}</span>;
}

function renderAt(url = '/') {
  return render(<MemoryRouter initialEntries={[url]}><Index /><Where /></MemoryRouter>);
}

const names = () => screen.queryAllByRole('button', { name: /^Abrir ficha de/ }).map(b => b.getAttribute('aria-label')!.replace('Abrir ficha de ', ''));

beforeEach(() => {
  characters = Array.from({ length: 30 }, (_, i) => make(i + 1));
  Element.prototype.scrollIntoView = vi.fn();
});

describe('listagem de fichas', () => {
  it('mostra 12 fichas por padrão e avança e volta de página', () => {
    renderAt();
    expect(names()).toHaveLength(12);
    expect(screen.getByRole('button', { name: 'Página anterior' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Próxima página' }));
    expect(names()[0]).toBe('Herói 13');
    expect(screen.getByTestId('url')).toHaveTextContent('pagina=2');
    expect(screen.getByRole('status')).toHaveTextContent('Página 2 de 3');

    fireEvent.click(screen.getByRole('button', { name: 'Próxima página' }));
    expect(names()).toHaveLength(6);
    expect(screen.getByRole('button', { name: 'Próxima página' })).toBeDisabled();

    fireEvent.click(screen.getByRole('button', { name: 'Página anterior' }));
    expect(names()[0]).toBe('Herói 13');
  });

  it('filtrar volta para a primeira página', () => {
    renderAt('/?pagina=2');
    expect(names()[0]).toBe('Herói 13');
    fireEvent.change(screen.getByLabelText('Nome do personagem'), { target: { value: 'herói 2' } });
    expect(names()).toHaveLength(10);
    expect(names()[0]).toBe('Herói 20');
    expect(screen.getByTestId('url').textContent).not.toContain('pagina');
  });

  it('filtra por classe', () => {
    characters = [make(1, 'Bruxo — Arquifada'), make(2, 'Guerreiro')];
    renderAt();
    fireEvent.change(screen.getByLabelText('Classe'), { target: { value: 'bruxo' } });
    expect(names()).toEqual(['Herói 01']);
  });

  it('o sistema vem da URL e só lista os sistemas do registro', () => {
    characters = [make(1, 'Guerreiro', 'dnd5_5e'), make(2, 'Arcanista', 'tormenta20')];
    renderAt('/?sistema=tormenta20');
    expect(names()).toEqual(['Herói 02']);
    expect(within(screen.getByRole('search')).getByRole('combobox', { name: 'Sistema' })).toHaveTextContent('T');
  });

  it('sem resultados oferece limpar os filtros', () => {
    renderAt('/?nome=inexistente');
    expect(screen.getByText('Nenhuma ficha encontrada com esses filtros.')).toBeInTheDocument();
    expect(screen.queryByRole('navigation', { name: 'Paginação das fichas' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    expect(names()).toHaveLength(12);
    expect(screen.getByTestId('url')).toHaveTextContent('');
  });

  it('página além do fim mostra a última, como depois de excluir a última ficha', () => {
    renderAt('/?pagina=9');
    expect(names()).toHaveLength(6);
    expect(screen.getByRole('status')).toHaveTextContent('Página 3 de 3');
  });

  it('com poucas fichas não mostra paginação', () => {
    characters = Array.from({ length: 6 }, (_, i) => make(i + 1));
    renderAt();
    expect(names()).toHaveLength(6);
    expect(screen.queryByRole('navigation', { name: 'Paginação das fichas' })).not.toBeInTheDocument();
  });

  it('sem nenhuma ficha mantém a tela vazia, sem filtros', () => {
    characters = [];
    renderAt();
    expect(screen.getByText('Nenhuma ficha criada ainda.')).toBeInTheDocument();
    expect(screen.queryByRole('search')).not.toBeInTheDocument();
  });
});
