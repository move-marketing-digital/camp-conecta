import { useId } from 'react';
import { LAUNCH_ROLES, type LaunchRole } from '../types/participant';

const descriptions: Record<LaunchRole, string> = {
  Especialista: 'Quero lançar um produto da minha área.',
  Estrategista: 'Planejo e conduzo lançamentos.',
};

interface LaunchRolePickerProps {
  value: LaunchRole | null;
  onChange: (role: LaunchRole | null) => void;
  disabled?: boolean;
  required?: boolean;
}

export function LaunchRolePicker({ value, onChange, disabled, required = false }: LaunchRolePickerProps) {
  const groupId = useId();

  return (
    <fieldset disabled={disabled} className="min-w-0 space-y-2">
      <legend className="font-semibold">Qual é seu papel em lançamentos?{required && ' *'}</legend>
      <div className="grid gap-2 sm:grid-cols-2">
        {LAUNCH_ROLES.map((role) => {
          const id = `${groupId}-${role}`;
          const isSelected = value === role;
          return (
            <label
              key={role}
              className={`flex min-h-12 cursor-pointer items-start gap-2.5 rounded-md border p-3 text-sm focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-[var(--camp-brasa-text)] ${isSelected
                ? 'border-[#b4230e] bg-[#fff0ed] dark:border-[#ff8573] dark:bg-[#2c1916]'
                : 'border-[var(--camp-line-150)] hover:bg-[var(--camp-bg-200)]'}`}
            >
              <input
                type="radio"
                name={groupId}
                value={role}
                checked={isSelected}
                required={required}
                onChange={() => onChange(role)}
                aria-labelledby={`${id}-label`}
                aria-describedby={`${id}-description`}
                className="mt-0.5 size-4 shrink-0 accent-[#b4230e] dark:accent-[#ff8573]"
              />
              <span className="min-w-0">
                <span id={`${id}-label`} className="block font-semibold">{role}</span>
                <span id={`${id}-description`} className="mt-0.5 block text-xs text-[var(--camp-ink-200)]">
                  {descriptions[role]}
                </span>
              </span>
            </label>
          );
        })}
      </div>
      {value && !required && (
        <button
          type="button"
          onClick={() => onChange(null)}
          className="min-h-9 cursor-pointer text-xs font-medium text-[var(--camp-ink-300)] underline underline-offset-4 disabled:cursor-default disabled:opacity-60"
        >
          Limpar escolha
        </button>
      )}
    </fieldset>
  );
}
