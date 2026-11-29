import { Button, Link } from '@fluentui/react-components';
import type { ComponentProps, MouseEvent, ReactNode } from 'react';
import { useNavigate } from 'react-router-dom';

function useRouterClick(to: string) {
  const navigate = useNavigate();
  return (event: MouseEvent<HTMLElement>) => {
    const modified = event.metaKey || event.ctrlKey || event.shiftKey || event.altKey;
    if (event.button !== 0 || modified) return;
    event.preventDefault();
    navigate(to);
  };
}

interface AppLinkProps {
  to: string;
  children: ReactNode;
  className?: string;
}

export function AppLink({ to, children, className }: AppLinkProps) {
  const onClick = useRouterClick(to);
  return (
    <Link href={to} onClick={onClick} className={className}>
      {children}
    </Link>
  );
}

interface LinkButtonProps extends Pick<ComponentProps<typeof Button>, 'appearance' | 'icon' | 'className' | 'size'> {
  to: string;
  children: ReactNode;
}

export function LinkButton({ to, children, ...rest }: LinkButtonProps) {
  const onClick = useRouterClick(to);
  return (
    <Button as="a" href={to} onClick={onClick} {...rest}>
      {children}
    </Button>
  );
}
