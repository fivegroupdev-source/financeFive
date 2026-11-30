import { checkPassword } from "@/lib/passwordValidation";
import { Check, X } from "lucide-react";

interface Props {
  password: string;
}

const PasswordRequirements = ({ password }: Props) => {
  const checks = checkPassword(password);
  return (
    <ul className="mt-2 space-y-1 text-xs">
      {checks.map((c) => (
        <li
          key={c.label}
          className={`flex items-center gap-1.5 ${
            c.ok ? "text-emerald-600" : "text-muted-foreground"
          }`}
        >
          {c.ok ? <Check className="w-3.5 h-3.5" /> : <X className="w-3.5 h-3.5" />}
          {c.label}
        </li>
      ))}
    </ul>
  );
};

export default PasswordRequirements;
