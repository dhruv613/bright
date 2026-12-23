import React from 'react';

export const BrightWordmark: React.FC<{ color?: 'light' | 'dark'; size?: string }> = ({
  color = 'light',
  size = '1.45rem',
}) => (
  <span data-logo className="br-wordmark" style={{ fontSize: size, color: color === 'light' ? '#FFFFFF' : '#111111' }}>
    BRIG<span className="gold">HT</span>
  </span>
);
