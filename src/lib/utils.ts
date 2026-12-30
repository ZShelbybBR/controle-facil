import { clsx, type ClassValue } from "clsx"
import { twMerge } from "tailwind-merge"
import { format } from "date-fns"
import { HIDDEN_VALUE, isValuesHidden } from "@/lib/privacy"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function formatCurrency(value: number): string {
  if (isValuesHidden()) return HIDDEN_VALUE
  return value.toLocaleString("pt-BR", {
    style: "currency",
    currency: "BRL",
  })
}

export function formatDate(date: string | Date): string {
  return format(date, "dd/MM/yyyy")
}
