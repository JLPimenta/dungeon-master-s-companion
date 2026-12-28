import { useRef } from 'react';
import { cn } from '@/lib/utils';
import { applyHitPointTotal, getHitPointTotal, type HitPointPool } from '@/utils/calculations';
import { NumberField } from './NumberField';

interface HpTotalFieldProps {
  hp: HitPointPool;
  onChange: (patch: Pick<HitPointPool, 'current' | 'temp'>) => void;
  /** PV negativos (Tormenta20). */
  allowNegative?: boolean;
  disabled?: boolean;
  className?: string;
}

/**
 * Vida que o personagem tem agora: PV atuais + temporários. Fica azul quando
 * há temporários no total.
 *
 * O NumberField grava a cada tecla, e digitar "95" passa por "9". Por isso a
 * conta parte sempre dos PV de quando o campo ganhou foco; senão, a tecla do
 * meio já teria gastado os temporários.
 *
 * "-23" é dano e "+8" é cura; Enter conclui. No Tormenta20, PV negativos vêm
 * do dano (5 PV e "-9" = -4), porque o sinal sempre significa conta.
 */
export function HpTotalField({ hp, onChange, allowNegative = false, disabled, className }: HpTotalFieldProps) {
  const atFocus = useRef<HitPointPool | null>(null);
  const setTotal = (toTotal: (start: HitPointPool) => number) => {
    const start = { ...(atFocus.current ?? hp), max: hp.max };
    const total = toTotal(start);
    onChange(applyHitPointTotal(start, allowNegative ? total : Math.max(0, total)));
  };
  return (
    <NumberField
      aria-label="Pontos de vida atuais"
      title={`${hp.temp > 0 ? `Inclui ${hp.temp} temporários. ` : ''}Digite o novo total, -23 para dano ou +8 para cura.`}
      value={getHitPointTotal(hp)}
      onFocus={() => { atFocus.current = hp; }}
      onBlur={() => { atFocus.current = null; }}
      onKeyDown={e => { if (e.key === 'Enter') e.currentTarget.blur(); }}
      onChange={total => setTotal(() => total)}
      onDelta={delta => setTotal(start => getHitPointTotal(start) + delta)}
      disabled={disabled}
      className={cn(className, hp.temp > 0 && 'text-hp-temp-foreground')}
    />
  );
}
