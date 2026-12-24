import { Link } from "./link";
import { cn } from "@/lib/ui/cn";

type ButtonLook = {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "danger"; // danger: bridge rule in globals.css
  size?: "sm" | "lg";
};
type ButtonProps = React.ButtonHTMLAttributes<HTMLButtonElement> & ButtonLook;

// For a link with behavior of its own.
export const buttonClass = ({ variant = "primary", size }: ButtonLook, className?: string) =>
  cn("sq-btn", `sq-btn-${variant}`, size && `sq-btn-${size}`, className);

export function Button({ variant, size, className, type = "button", ...rest }: ButtonProps) {
  return <button type={type} className={buttonClass({ variant, size }, className)} {...rest} />;
}

// The same look as a link (calls to action that navigate).
export function ButtonLink({
  href,
  variant,
  size,
  className,
  prefetch,
  children,
}: ButtonLook & {
  href: string;
  className?: string;
  prefetch?: false; // for a page whose answer changes once someone signs in
  children: React.ReactNode;
}) {
  return (
    <Link href={href} prefetch={prefetch} className={buttonClass({ variant, size }, className)}>
      {children}
    </Link>
  );
}
