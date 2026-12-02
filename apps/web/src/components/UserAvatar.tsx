import { generateAvatarDataUri } from '@elearningpad/shared';

interface UserAvatarProps {
  name: string;
  color?: string;
  avatarUrl?: string;
  size?: number;
  online?: boolean;
  sticky?: 'green' | 'yellow' | 'red' | 'idle';
}

export function UserAvatar({
  name,
  color = '#4f46e5',
  avatarUrl,
  size = 24,
  online,
  sticky,
}: UserAvatarProps) {
  const src = avatarUrl || generateAvatarDataUri(name, color, name.length);
  const ringColor =
    sticky === 'red'
      ? '#ef4444'
      : sticky === 'yellow'
        ? '#eab308'
        : sticky === 'green'
          ? '#22c55e'
          : color;

  return (
    <span
      style={{
        position: 'relative',
        display: 'inline-flex',
        flexShrink: 0,
        width: size,
        height: size,
      }}
    >
      <img
        src={src}
        alt={`${name} profile`}
        width={size}
        height={size}
        style={{
          width: size,
          height: size,
          borderRadius: '50%',
          objectFit: 'cover',
          border: `2px solid ${ringColor}`,
          display: 'block',
        }}
      />
      {online && (
        <span
          aria-hidden="true"
          style={{
            position: 'absolute',
            right: -1,
            bottom: -1,
            width: Math.max(7, Math.round(size * 0.28)),
            height: Math.max(7, Math.round(size * 0.28)),
            borderRadius: '50%',
            background: '#22c55e',
            border: '1.5px solid var(--surface)',
          }}
        />
      )}
    </span>
  );
}
