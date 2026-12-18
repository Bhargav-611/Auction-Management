export function formatCurrency(amount: number | string | null | undefined): string {
  if (amount === null || amount === undefined || amount === "") {
    return "—";
  }
  const num = Number(amount);
  if (!Number.isFinite(num)) return "—";
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(num);
}

export function formatDateTime(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString("en-IN", {
    dateStyle: "medium",
    timeStyle: "medium",
  });
}

export function formatDateOnly(value: string | Date | null | undefined): string {
  if (!value) return "—";
  const d = value instanceof Date ? value : new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleDateString("en-IN", {
    dateStyle: "medium",
  });
}

export function formatCountdown(
  targetIso: string | null | undefined,
  nowMs: number = Date.now()
): { text: string; expired: boolean; totalSeconds: number } {
  if (!targetIso) {
    return { text: "—", expired: false, totalSeconds: 0 };
  }
  const targetMs = new Date(targetIso).getTime();
  if (Number.isNaN(targetMs)) {
    return { text: "—", expired: false, totalSeconds: 0 };
  }

  const diffMs = targetMs - nowMs;
  if (diffMs <= 0) {
    return { text: "00:00:00", expired: true, totalSeconds: 0 };
  }

  const totalSeconds = Math.floor(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  const pad = (n: number) => String(n).padStart(2, "0");
  if (days > 0) {
    return {
      text: `${days}d ${pad(hours)}h ${pad(minutes)}m`,
      expired: false,
      totalSeconds,
    };
  }
  return {
    text: `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`,
    expired: false,
    totalSeconds,
  };
}

export function toDatetimeLocalInput(iso: string | Date | null | undefined): string {
  if (!iso) return "";
  const d = iso instanceof Date ? iso : new Date(iso);
  if (Number.isNaN(d.getTime())) return "";
  const offset = d.getTimezoneOffset();
  const local = new Date(d.getTime() - offset * 60000);
  return local.toISOString().slice(0, 16);
}
