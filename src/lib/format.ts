export function formatPrice(n: number, currency = "PEN"): string {
  return new Intl.NumberFormat("es-PE", { style: "currency", currency }).format(n);
}

export const PRODUCTION_LABELS: Record<string, string> = {
  ESPERANDO_PAGO: "Esperando pago",
  PENDIENTE_MATRIZ: "Pendiente de matriz",
  EN_BORDADO: "En bordado",
  CONTROL_CALIDAD: "Control de calidad",
  EMPACADO: "Empacado",
  ENVIADO: "Enviado",
  CANCELADO: "Cancelado",
};

export const PAYMENT_LABELS: Record<string, string> = {
  PENDIENTE: "Pendiente",
  PAGADO: "Pagado",
  RECHAZADO: "Rechazado",
  EXPIRADO: "Expirado",
};
