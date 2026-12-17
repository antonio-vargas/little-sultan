import Image from "next/image";
import logo from "../../public/logo.png";

/** Logotipo: parche bordado del pequeño sultán + wordmark redondeado. */
export function Logo({ size = 44, eager = false }: { size?: number; eager?: boolean }) {
  return (
    <span className="flex items-center gap-2">
      <Image
        src={logo}
        alt=""
        width={size}
        height={size}
        sizes={`${size}px`}
        loading={eager ? "eager" : "lazy"}
        className="shrink-0 drop-shadow-[0_2px_3px_rgb(59_46_74/0.18)]"
        style={{ width: size, height: size }}
      />
      <span className="font-display text-xl font-semibold leading-none tracking-tight">
        little <span className="text-brand">sultan</span>
      </span>
    </span>
  );
}
