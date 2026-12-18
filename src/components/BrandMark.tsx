export function BrandMark({
  className = "h-9 w-auto",
  darkSurface = false,
}: {
  className?: string;
  inverted?: boolean;
  darkSurface?: boolean;
}) {
  return (
    <span
      className={`inline-flex items-center transition-colors ${
        darkSurface
          ? "bg-[#F6F3EC]/95 backdrop-blur-md px-2.5 py-1 rounded-md border border-white/20"
          : ""
      }`}
    >
      <img
        src="/logo-ingruma.avif"
        alt="Cabañas Mirador Ingrumá"
        className={`${className} object-contain`}
      />
    </span>
  );
}
