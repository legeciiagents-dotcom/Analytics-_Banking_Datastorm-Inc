import { Avatar } from '@fluentui/react-components';

interface InstitutionAvatarProps {
  name: string;
  size?: 28 | 32 | 36 | 40 | 48;
}

// Institutions have no logos, so initials stand in. The name is always rendered next to it.
export function InstitutionAvatar({ name, size = 40 }: InstitutionAvatarProps) {
  return <Avatar name={name} size={size} color="brand" aria-hidden="true" />;
}
