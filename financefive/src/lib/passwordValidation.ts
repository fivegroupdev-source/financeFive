export interface PasswordCheck {
  label: string;
  ok: boolean;
}

export const checkPassword = (password: string): PasswordCheck[] => [
  { label: "No mínimo 8 caracteres", ok: password.length >= 8 },
  { label: "1 letra maiúscula (A-Z)", ok: /[A-Z]/.test(password) },
  { label: "1 letra minúscula (a-z)", ok: /[a-z]/.test(password) },
  { label: "1 número (0-9)", ok: /\d/.test(password) },
  { label: "1 caractere especial (!@#$...)", ok: /[^A-Za-z0-9]/.test(password) },
];

export const isStrongPassword = (password: string): boolean =>
  checkPassword(password).every((c) => c.ok);
