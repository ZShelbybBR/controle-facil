import { Eye, EyeOff } from 'lucide-react';
import { usePrivacy } from '@/hooks/usePrivacy';
import { Button } from '@/components/ui/button';
import { cn } from '@/lib/utils';

export function PrivacyToggle({ className }: { className?: string }) {
  const { hidden, toggle } = usePrivacy();
  const label = hidden ? 'Mostrar valores' : 'Ocultar valores';
  return (
    <Button
      variant="ghost"
      size="icon-sm"
      onClick={toggle}
      aria-label={label}
      aria-pressed={hidden}
      title={label}
      className={cn(
        'relative h-8 w-8 rounded-lg transition-colors duration-200',
        'hover:bg-white/10 text-slate-400 hover:text-white',
        className
      )}
    >
      {hidden ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
    </Button>
  );
}
