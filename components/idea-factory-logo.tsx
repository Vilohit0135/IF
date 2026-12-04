import Image from "next/image";

export function IdeaFactoryLogo({ className = "" }: { className?: string }) {
  return (
    // Crop the uploaded canvas and blend out its baked-in checkerboard on light surfaces.
    <span className={`relative inline-block aspect-[5.4] overflow-hidden mix-blend-multiply ${className}`}>
      <Image
        src="/if-logo.png"
        alt="Idea Factory"
        width={688}
        height={384}
        sizes="128px"
        className="absolute top-1/2 left-1/2 h-auto w-[128%] max-w-none -translate-x-1/2 -translate-y-[51.5%] brightness-150 contrast-200 grayscale"
      />
    </span>
  );
}
