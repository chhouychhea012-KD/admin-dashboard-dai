import { cn } from "@/lib/utils";

interface CheckboxProps extends Omit<React.InputHTMLAttributes<HTMLInputElement>, "type"> {
  label?: React.ReactNode;
  containerClassName?: string;
}

export function Checkbox({ className, containerClassName, label, ...props }: CheckboxProps) {
  const box = (
    <input
      type="checkbox"
      className={cn(
        "checkbox-control",
        className,
      )}
      {...props}
    />
  );

  if (!label) return box;

  return (
      <label className={cn("checkbox-label text-sm", containerClassName)}>
      {box}
        <span className="min-w-0">{label}</span>
    </label>
  );
}
