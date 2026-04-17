import React from 'react';

export default function BrandLogo({ className = "" }) {
  return (
    <img 
      src="/logo.jpg" 
      alt="Traide Markets Logo" 
      className={`object-contain ${className}`}
    />
  );
}
