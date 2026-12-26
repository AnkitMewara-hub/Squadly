import * as CheckboxPrimitive from '@radix-ui/react-checkbox';
import * as DialogPrimitive from '@radix-ui/react-dialog';
import * as RadioGroupPrimitive from '@radix-ui/react-radio-group';
import * as SelectPrimitive from '@radix-ui/react-select';
import * as SwitchPrimitive from '@radix-ui/react-switch';
import * as TabsPrimitive from '@radix-ui/react-tabs';
import * as TooltipPrimitive from '@radix-ui/react-tooltip';
import { Check, ChevronDown, X } from 'lucide-react';
import type { ReactNode } from 'react';

export function QcTooltipProvider({ children }: { children: ReactNode }) {
  return <TooltipPrimitive.Provider delayDuration={250}>{children}</TooltipPrimitive.Provider>;
}

export function QcTooltip({ label, children }: { label: string; children: ReactNode }) {
  if (!label) return <>{children}</>;
  return (
    <TooltipPrimitive.Root>
      <TooltipPrimitive.Trigger asChild>{children}</TooltipPrimitive.Trigger>
      <TooltipPrimitive.Portal>
        <TooltipPrimitive.Content
          sideOffset={6}
          className="z-[90] px-2.5 py-1.5 rounded-[8px] bg-overlay border border-border-strong text-[12px] text-text shadow-raised"
        >
          {label}
        </TooltipPrimitive.Content>
      </TooltipPrimitive.Portal>
    </TooltipPrimitive.Root>
  );
}

export function QcCheckbox({
  checked,
  onCheckedChange,
  disabled,
  id,
  ariaLabel,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  disabled?: boolean;
  id?: string;
  ariaLabel?: string;
}) {
  return (
    <CheckboxPrimitive.Root
      id={id}
      checked={checked}
      disabled={disabled}
      aria-label={ariaLabel}
      onCheckedChange={(v) => onCheckedChange(v === true)}
      className="w-[18px] h-[18px] shrink-0 rounded-[5px] border border-border-strong bg-surface-app data-[state=checked]:bg-accent data-[state=checked]:border-accent text-accent-fg flex items-center justify-center transition-colors duration-150 disabled:opacity-45"
    >
      <CheckboxPrimitive.Indicator>
        <Check className="w-3 h-3" strokeWidth={2.75} />
      </CheckboxPrimitive.Indicator>
    </CheckboxPrimitive.Root>
  );
}

export function QcSwitch({
  checked,
  onCheckedChange,
  id,
  ariaLabel,
}: {
  checked: boolean;
  onCheckedChange: (checked: boolean) => void;
  id?: string;
  ariaLabel?: string;
}) {
  return (
    <SwitchPrimitive.Root
      id={id}
      checked={checked}
      aria-label={ariaLabel}
      onCheckedChange={onCheckedChange}
      className="w-9 h-5 shrink-0 rounded-full bg-border-strong data-[state=checked]:bg-accent p-0.5 transition-colors duration-150 relative"
    >
      <SwitchPrimitive.Thumb className="block w-4 h-4 rounded-full bg-surface-raised shadow-panel transition-transform duration-150 data-[state=checked]:translate-x-4" />
    </SwitchPrimitive.Root>
  );
}

export interface SelectOption {
  value: string;
  label: string;
}

export function QcSelect({
  value,
  onValueChange,
  options,
  placeholder = 'Select...',
  ariaLabel,
  className = '',
  id,
}: {
  value: string;
  onValueChange: (val: string) => void;
  options: SelectOption[];
  placeholder?: string;
  ariaLabel?: string;
  className?: string;
  id?: string;
}) {
  const safeVal = value === '' ? '__qc_empty__' : value;
  return (
    <SelectPrimitive.Root
      value={safeVal}
      onValueChange={(v) => onValueChange(v === '__qc_empty__' ? '' : v)}
    >
      <SelectPrimitive.Trigger
        id={id}
        aria-label={ariaLabel}
        className={`qc-input inline-flex items-center justify-between gap-2 px-3 py-2 text-[13px] font-medium bg-raised hover:bg-overlay whitespace-nowrap ${className}`}
      >
        <SelectPrimitive.Value placeholder={placeholder} />
        <SelectPrimitive.Icon>
          <ChevronDown className="w-3.5 h-3.5 text-text-muted shrink-0" strokeWidth={1.75} />
        </SelectPrimitive.Icon>
      </SelectPrimitive.Trigger>
      <SelectPrimitive.Portal>
        <SelectPrimitive.Content
          position="popper"
          sideOffset={6}
          className="z-[95] min-w-[var(--radix-select-trigger-width)] max-h-64 overflow-y-auto qc-scroll rounded-[10px] bg-overlay border border-border-strong p-1 shadow-dialog"
        >
          <SelectPrimitive.Viewport>
            {options.map((opt) => (
              <SelectPrimitive.Item
                key={opt.value === '' ? '__qc_empty__' : opt.value}
                value={opt.value === '' ? '__qc_empty__' : opt.value}
                className="relative flex items-center justify-between gap-3 px-2.5 py-2 rounded-[6px] text-[13px] text-text cursor-pointer select-none outline-none data-[highlighted]:bg-surface-raised data-[state=checked]:text-accent-text data-[state=checked]:font-medium"
              >
                <SelectPrimitive.ItemText>{opt.label}</SelectPrimitive.ItemText>
                <SelectPrimitive.ItemIndicator>
                  <Check className="w-3.5 h-3.5 text-accent-text" strokeWidth={2} />
                </SelectPrimitive.ItemIndicator>
              </SelectPrimitive.Item>
            ))}
          </SelectPrimitive.Viewport>
        </SelectPrimitive.Content>
      </SelectPrimitive.Portal>
    </SelectPrimitive.Root>
  );
}

export function QcRadioGroup({
  value,
  onValueChange,
  options,
  ariaLabel,
  className = '',
}: {
  value: string;
  onValueChange: (val: string) => void;
  options: SelectOption[];
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <RadioGroupPrimitive.Root
      value={value}
      aria-label={ariaLabel}
      onValueChange={onValueChange}
      className={`flex flex-wrap gap-2 ${className}`}
    >
      {options.map((opt) => (
        <label
          key={opt.value}
          className="inline-flex items-center gap-2 text-[13px] text-text cursor-pointer"
        >
          <RadioGroupPrimitive.Item
            value={opt.value}
            className="w-4 h-4 rounded-full border border-border-strong bg-surface-app data-[state=checked]:border-accent flex items-center justify-center"
          >
            <RadioGroupPrimitive.Indicator className="w-2 h-2 rounded-full bg-accent" />
          </RadioGroupPrimitive.Item>
          <span>{opt.label}</span>
        </label>
      ))}
    </RadioGroupPrimitive.Root>
  );
}

export function SegmentedControl<T extends string | number>({
  value,
  onChange,
  options,
  ariaLabel,
  className = '',
}: {
  value: T;
  onChange: (val: T) => void;
  options: Array<{ value: T; label: string }>;
  ariaLabel?: string;
  className?: string;
}) {
  return (
    <div
      role="group"
      aria-label={ariaLabel}
      className={`inline-flex items-center gap-0.5 p-1 rounded-[8px] bg-surface-app border border-border ${className}`}
    >
      {options.map((opt) => {
        const active = opt.value === value;
        return (
          <button
            key={String(opt.value)}
            type="button"
            aria-pressed={active}
            onClick={() => onChange(opt.value)}
            className={`flex-1 px-3 py-1.5 rounded-[6px] text-[13px] font-medium transition-all duration-150 ${
              active
                ? 'bg-overlay text-text shadow-panel'
                : 'text-text-muted hover:text-text'
            }`}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}

export const QcTabs = TabsPrimitive.Root;
export function QcTabsList({ children, className = '' }: { children: ReactNode; className?: string }) {
  return (
    <TabsPrimitive.List
      className={`inline-flex items-center gap-1 border-b border-border w-full ${className}`}
    >
      {children}
    </TabsPrimitive.List>
  );
}
export function QcTabsTrigger({
  value,
  children,
  className = '',
}: {
  value: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <TabsPrimitive.Trigger
      value={value}
      className={`px-3 py-2.5 text-[13px] font-medium border-b-2 -mb-px border-transparent text-text-muted hover:text-text data-[state=active]:border-accent data-[state=active]:text-text transition-colors duration-150 ${className}`}
    >
      {children}
    </TabsPrimitive.Trigger>
  );
}
export const QcTabsContent = TabsPrimitive.Content;

export function QcDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  maxWidth = 'max-w-lg',
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  children: ReactNode;
  maxWidth?: string;
}) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-[80] bg-surface-app/75" />
        <DialogPrimitive.Content
          className={`fixed left-1/2 top-1/2 z-[85] -translate-x-1/2 -translate-y-1/2 w-[calc(100vw-2rem)] ${maxWidth} qc-dialog-surface p-5 space-y-4`}
        >
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-1 min-w-0">
              <DialogPrimitive.Title className="text-[16px] font-semibold text-text">
                {title}
              </DialogPrimitive.Title>
              {description && (
                <DialogPrimitive.Description className="text-[13px] text-text-muted">
                  {description}
                </DialogPrimitive.Description>
              )}
            </div>
            <DialogPrimitive.Close
              aria-label="Close dialog"
              className="p-1 rounded-[6px] text-text-muted hover:text-text hover:bg-raised"
            >
              <X className="w-4 h-4" strokeWidth={1.5} />
            </DialogPrimitive.Close>
          </div>
          {children}
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  );
}

export function EmptyState({
  title,
  description,
  action,
}: {
  title: string;
  description: string;
  action?: ReactNode;
}) {
  return (
    <div className="py-8 px-5 rounded-[12px] border border-border-subtle bg-surface-app/60 text-center space-y-2">
      <p className="font-serif italic text-[20px] text-text leading-snug">{title}</p>
      <p className="text-[13px] text-text-muted max-w-sm mx-auto">{description}</p>
      {action && <div className="pt-2">{action}</div>}
    </div>
  );
}
