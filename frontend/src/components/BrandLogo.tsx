import React from 'react';

interface BrandLogoProps {
  size?: number;
  borderRadius?: number | string;
  style?: React.CSSProperties;
  alt?: string;
}

/**
 * Reusable Student OS brand mark rendering the application logo asset.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({
  size = 38,
  borderRadius = 12,
  style,
  alt = 'Student OS Logo',
}) => {
  const src = size > 64 ? '/logo-512.png' : '/logo-192.png';

  return (
    <img
      src={src}
      alt={alt}
      width={size}
      height={size}
      style={{
        width: `${size}px`,
        height: `${size}px`,
        borderRadius: typeof borderRadius === 'number' ? `${borderRadius}px` : borderRadius,
        objectFit: 'cover',
        display: 'block',
        flexShrink: 0,
        boxShadow: '3px 4px 10px rgba(0, 0, 0, 0.2)',
        ...style,
      }}
    />
  );
};
