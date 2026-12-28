import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { PAGE_SIZE_OPTIONS } from '@/utils/characterList';

interface Props {
  page: number;
  totalPages: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
}

const stepButton =
  'inline-flex h-11 min-w-11 items-center justify-center gap-1.5 rounded-lg px-2.5 text-base text-foreground transition-[background-color,opacity,transform] ' +
  'hover:bg-secondary active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ' +
  'disabled:pointer-events-none disabled:opacity-45 [&_svg]:size-[18px] [&_svg]:shrink-0';

/** Paginação só com anterior e próximo, mais o seletor de fichas por página. No celular, os botões viram só ícone. */
export function CharacterPagination({ page, totalPages, pageSize, onPageChange, onPageSizeChange }: Props) {
  return (
    <nav aria-label="Paginação das fichas" className="mt-6 flex items-center justify-center gap-3 sm:gap-5">
      <div className="flex items-center gap-2">
        <span id="page-size-label" className="whitespace-nowrap text-base">
          <span className="sm:hidden">Por página</span>
          <span className="hidden sm:inline">Fichas por página</span>
        </span>
        <Select value={String(pageSize)} onValueChange={value => onPageSizeChange(Number(value))}>
          <SelectTrigger
            aria-labelledby="page-size-label"
            className="h-11 w-[76px] rounded-lg border-border/70 bg-card text-base focus:ring-1 focus:ring-primary focus:ring-offset-0 dark:bg-background"
          >
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {PAGE_SIZE_OPTIONS.map(option => (
              <SelectItem key={option} value={String(option)} className="focus:bg-primary/15 focus:text-foreground">{option}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Página anterior"
          className={stepButton}
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
        >
          <ChevronLeft aria-hidden="true" />
          <span className="hidden sm:inline">Anterior</span>
        </button>
        <button
          type="button"
          aria-label="Próxima página"
          className={stepButton}
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
        >
          <span className="hidden sm:inline">Próximo</span>
          <ChevronRight aria-hidden="true" />
        </button>
      </div>

      <span role="status" className="sr-only">Página {page} de {totalPages}</span>
    </nav>
  );
}
