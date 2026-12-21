// shadcn/ui-style primitives (Radix + Tailwind), tuned to the MotoLedger look.
import { cva, type VariantProps } from 'class-variance-authority';
import { Check, ChevronDown, LoaderCircle, X } from 'lucide-react';
import { Checkbox as RCheckbox, Dialog as RDialog, DropdownMenu as RMenu, Popover as RPopover, Select as RSelect, Tooltip as RTooltip } from 'radix-ui';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';

export const buttonVariants = cva(
  'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-semibold whitespace-nowrap transition hover:brightness-105 active:brightness-95 disabled:opacity-60 [&_svg]:shrink-0',
  {
    variants: {
      variant: {
        green: 'btn-green text-white shadow-[0_3px_8px_rgb(1_120_85/0.35)]',
        white: 'bg-card text-navy shadow-card font-medium border border-white',
        outline: 'border border-[#2bb98a] bg-[#f2fcf8] text-aqua-ink',
        line: 'border border-field bg-card text-navy',
        ghost: 'text-navy hover:bg-band font-medium',
        danger: 'bg-danger text-white',
      },
      size: { lg: 'h-12 px-6 text-[1.1rem]', md: 'h-10 px-4 text-[0.98rem]', sm: 'h-8 px-3 text-[0.88rem]', icon: 'size-9' },
    },
    defaultVariants: { variant: 'green', size: 'md' },
  },
);
export type ButtonProps = ComponentProps<'button'> & VariantProps<typeof buttonVariants> & { busy?: boolean };
export const Button = ({ className, variant, size, busy, children, disabled, type = 'button', ...p }: ButtonProps) => (
  <button type={type} disabled={disabled || busy} className={cn(buttonVariants({ variant, size }), className)} {...p}>
    {busy && <LoaderCircle className="size-[1.1em] animate-spin" />}
    {children}
  </button>
);

export const fieldBox = 'h-[2.3rem] w-full rounded-lg border border-field bg-[#f8fbff] text-[0.94rem] text-ink placeholder:text-[#5b6f8f] outline-none transition focus-within:border-aqua focus-within:ring-2 focus-within:ring-aqua/25 max-lg:h-11 max-lg:text-base';
export const Input = ({ className, icon, end, ...p }: ComponentProps<'input'> & { icon?: ReactNode; end?: ReactNode }) => (
  <span className={cn(fieldBox, 'flex items-center gap-2.5 px-3 [&_svg]:size-[1.2rem] [&_svg]:shrink-0 [&>svg]:text-ocean-3', className)}>
    {icon}
    <input className="h-full min-w-0 flex-1 bg-transparent outline-none placeholder:text-[#5b6f8f]" {...p} />
    {end}
  </span>
);
export const Textarea = ({ className, ...p }: ComponentProps<'textarea'>) => <textarea rows={3} className={cn(fieldBox, 'h-auto max-lg:h-auto px-3 py-2', className)} {...p} />;

export type Option = { value: string; label: ReactNode; disabled?: boolean };
export const Select = ({ value, onChange, options, placeholder, icon, className, disabled, id, 'aria-label': aria }: { value: string; onChange: (v: string) => void; options: Option[]; placeholder?: string; icon?: ReactNode; className?: string; disabled?: boolean; id?: string; 'aria-label'?: string }) => (
  <RSelect.Root value={value} onValueChange={onChange} disabled={disabled}>
    <RSelect.Trigger id={id} aria-label={aria} className={cn(fieldBox, 'flex items-center gap-2.5 px-3 text-left data-placeholder:text-[#42587c] disabled:opacity-80 [&>svg]:size-[1.2rem] [&>svg]:shrink-0 [&>svg]:text-ocean-3', className)}>
      {icon}
      <span className="min-w-0 flex-1 truncate"><RSelect.Value placeholder={placeholder} /></span>
      <ChevronDown className="text-ink!" />
    </RSelect.Trigger>
    <RSelect.Portal>
      <RSelect.Content position="popper" sideOffset={4} className="pop-in thin-scroll z-60 max-h-72 min-w-(--radix-select-trigger-width) overflow-y-auto rounded-lg border border-line bg-white p-1 shadow-xl">
        <RSelect.Viewport>
          {options.map((o) => (
            <RSelect.Item key={o.value} value={o.value} disabled={o.disabled} className="flex cursor-pointer items-center justify-between gap-4 rounded-md px-3 py-2 text-[0.96rem] outline-none data-disabled:opacity-40 data-highlighted:bg-aqua-pale">
              <RSelect.ItemText>{o.label}</RSelect.ItemText>
              <RSelect.ItemIndicator><Check className="size-4 text-aqua-ink" /></RSelect.ItemIndicator>
            </RSelect.Item>
          ))}
          {!options.length && <p className="px-3 py-2 text-slate">Nothing to choose from</p>}
        </RSelect.Viewport>
      </RSelect.Content>
    </RSelect.Portal>
  </RSelect.Root>
);

export const Checkbox = ({ checked, onChange, children, className }: { checked: boolean; onChange: (v: boolean) => void; children: ReactNode; className?: string }) => (
  <label className={cn('inline-flex cursor-pointer items-center gap-2.5 text-[0.9rem] text-ink', className)}>
    <RCheckbox.Root checked={checked} onCheckedChange={(v) => onChange(v === true)} className="grid size-[1.2rem] shrink-0 place-items-center rounded-[0.25rem] border-[1.5px] border-ocean-3 bg-white data-[state=checked]:border-[#01926a] data-[state=checked]:bg-[#01a474]">
      <RCheckbox.Indicator><Check className="size-4 text-white" strokeWidth={3} /></RCheckbox.Indicator>
    </RCheckbox.Root>
    {children}
  </label>
);

export const Dialog = ({ open, onClose, title, sub, children, wide }: { open: boolean; onClose: () => void; title: ReactNode; sub?: ReactNode; children: ReactNode; wide?: boolean }) => (
  <RDialog.Root open={open} onOpenChange={(o) => !o && onClose()}>
    <RDialog.Portal>
      <RDialog.Overlay className="fixed inset-0 z-50 bg-ocean/55 backdrop-blur-[2px]" />
      <RDialog.Content aria-describedby={undefined} className={cn('pop-in thin-scroll fixed top-1/2 left-1/2 z-50 max-h-[92dvh] w-[calc(100vw-1.5rem)] -translate-1/2 overflow-y-auto rounded-2xl border border-white bg-card p-5 shadow-2xl outline-none sm:p-6', wide ? 'max-w-3xl' : 'max-w-lg')}>
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <RDialog.Title className="text-[1.35rem] leading-tight font-bold text-navy">{title}</RDialog.Title>
            {sub && <p className="mt-1 text-[0.95rem] text-slate">{sub}</p>}
          </div>
          <RDialog.Close aria-label="Close" className="rounded-md p-1.5 text-slate hover:bg-band"><X className="size-5" /></RDialog.Close>
        </div>
        {children}
      </RDialog.Content>
    </RDialog.Portal>
  </RDialog.Root>
);

export const Menu = ({ trigger, children, align = 'end' }: { trigger: ReactNode; children: ReactNode; align?: 'start' | 'end' }) => (
  <RMenu.Root modal={false}>
    <RMenu.Trigger asChild>{trigger}</RMenu.Trigger>
    <RMenu.Portal>
      <RMenu.Content align={align} sideOffset={6} className="pop-in z-60 min-w-48 rounded-lg border border-line bg-white p-1 shadow-xl">{children}</RMenu.Content>
    </RMenu.Portal>
  </RMenu.Root>
);
export const MenuItem = ({ danger, className, ...p }: ComponentProps<typeof RMenu.Item> & { danger?: boolean }) => (
  <RMenu.Item className={cn('flex cursor-pointer items-center gap-2.5 rounded-md px-3 py-2 text-[0.95rem] text-ink outline-none data-disabled:cursor-not-allowed data-disabled:opacity-40 data-highlighted:bg-aqua-pale [&_svg]:size-[1.1rem]', danger && 'text-danger data-highlighted:bg-red-50', className)} {...p} />
);

export const Popover = ({ trigger, children, open, onOpenChange, align = 'start', className }: { trigger: ReactNode; children: ReactNode; open?: boolean; onOpenChange?: (o: boolean) => void; align?: 'start' | 'end' | 'center'; className?: string }) => (
  <RPopover.Root open={open} onOpenChange={onOpenChange}>
    <RPopover.Trigger asChild>{trigger}</RPopover.Trigger>
    <RPopover.Portal>
      <RPopover.Content align={align} sideOffset={6} collisionPadding={8} className={cn('pop-in z-60 rounded-xl border border-line bg-white p-3 shadow-xl outline-none', className)}>{children}</RPopover.Content>
    </RPopover.Portal>
  </RPopover.Root>
);
export const PopoverClose = RPopover.Close;

export const Tip = ({ text, children }: { text: ReactNode; children: ReactNode }) => (
  <RTooltip.Provider delayDuration={150}>
    <RTooltip.Root>
      <RTooltip.Trigger asChild>{children}</RTooltip.Trigger>
      <RTooltip.Portal><RTooltip.Content sideOffset={5} className="pop-in z-70 max-w-72 rounded-lg bg-ocean px-3 py-2 text-[0.85rem] text-white shadow-lg">{text}</RTooltip.Content></RTooltip.Portal>
    </RTooltip.Root>
  </RTooltip.Provider>
);
