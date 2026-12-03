import clsx from 'clsx';

const OPCIONES = [
  ['becarios_prepa', 'Prepa'],
  ['becarios_maestria', 'Maestría'],
  ['becarios_uni_publica', 'Uni pública'],
  ['becarios_cetys', 'CETYS'],
  ['becarios_udem', 'UDEM'],
  ['becarios_tec', 'Tec'],
];

export default function SelectorSegmentos({
  valor,
  onChange,
}: {
  valor: string[];
  onChange: (v: string[]) => void;
}) {
  return (
    <div>
      <p className="text-sm font-medium text-gray-700 mb-1.5">
        Push solo a becarios de (vacío = todos)
      </p>
      <div className="flex flex-wrap gap-2">
        {OPCIONES.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() =>
              onChange(valor.includes(id) ? valor.filter((x) => x !== id) : [...valor, id])
            }
            className={clsx(
              'px-3 py-1.5 rounded-lg border text-sm',
              valor.includes(id)
                ? 'border-fer-blue bg-blue-50 text-fer-blue'
                : 'border-gray-200 text-gray-500'
            )}
          >
            {label}
          </button>
        ))}
      </div>
    </div>
  );
}