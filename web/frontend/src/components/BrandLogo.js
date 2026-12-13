export default function BrandLogo({ size = 'md', className = '' }) {
  const isSmall = size === 'sm';
  const textSizeClass = isSmall ? 'text-[19px]' : 'text-[22px]';
  const dotSizeClass = isSmall ? 'w-[5px] h-[5px]' : 'w-[6px] h-[6px]';

  return (
    <span
      className={`inline-flex items-baseline leading-none tracking-tight select-none ${textSizeClass} ${className}`}
      aria-label="PKC Techs."
    >
      <span className="font-black text-[#0B1528]">PKC</span>
      <span className="font-medium text-[#0B1528] ml-1">Techs</span>
      <span
        className={`inline-block rounded-full bg-[#00A859] ml-[2px] shrink-0 ${dotSizeClass}`}
        aria-hidden="true"
      />
    </span>
  );
}
