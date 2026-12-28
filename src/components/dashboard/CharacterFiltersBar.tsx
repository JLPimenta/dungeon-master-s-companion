import { Input } from '@/components/ui/input';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { accountInput } from '@/components/account/ui';
import { AVAILABLE_SYSTEMS } from '@/systems/registry';
import { cn } from '@/lib/utils';
import { ALL_SYSTEMS, type CharacterFilters } from '@/utils/characterList';

interface Props {
  filters: CharacterFilters;
  onChange: (patch: Partial<CharacterFilters>) => void;
}

const fieldClass = cn(accountInput, 'h-11');
const optionClass = 'focus:bg-primary/15 focus:text-foreground';

/**
 * Filtros da listagem. Sem rótulos visíveis para não empurrar as fichas para baixo no
 * celular: lá são duas linhas (nome; classe e sistema), no computador uma só.
 */
export function CharacterFiltersBar({ filters, onChange }: Props) {
  const showSystem = AVAILABLE_SYSTEMS.length > 1;

  return (
    <div
      role="search"
      aria-label="Filtrar fichas"
      className={cn('mb-4 grid grid-cols-2 gap-2', showSystem ? 'md:grid-cols-[2fr_1.5fr_1fr]' : 'md:grid-cols-[2fr_1.5fr]')}
    >
      <Input
        type="search"
        aria-label="Nome do personagem"
        placeholder="Nome do personagem"
        value={filters.name}
        onChange={e => onChange({ name: e.target.value })}
        className={cn(fieldClass, 'col-span-2 md:col-span-1')}
      />
      <Input
        type="search"
        aria-label="Classe"
        placeholder="Classe"
        value={filters.className}
        onChange={e => onChange({ className: e.target.value })}
        className={cn(fieldClass, !showSystem && 'col-span-2 md:col-span-1')}
      />
      {showSystem && (
        <Select value={filters.system} onValueChange={system => onChange({ system })}>
          <SelectTrigger aria-label="Sistema" className={cn(fieldClass, 'text-left focus:ring-1 focus:ring-primary focus:ring-offset-0')}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value={ALL_SYSTEMS} className={optionClass}>Todos os sistemas</SelectItem>
            {AVAILABLE_SYSTEMS.map(system => (
              <SelectItem key={system.id} value={system.id} className={optionClass}>{system.shortLabel}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </div>
  );
}
