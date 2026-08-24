export const COUNTIES = ["Garland", "Pulaski", "White", "Saline", "Woodruff"];
export const CATEGORIES = ["Home", "Auto"];

export const CATEGORY_META: Record<string, { label: string; icon: string }> = {
  Home: { label: "HOME", icon: "home" },
  Auto: { label: "AUTO", icon: "car" },
};

export const STATUS_LABEL: Record<string, string> = {
  open: "OPEN FOR BIDS",
  assigned: "AWAITING PAYMENT",
  paid: "PAID",
  completed: "COMPLETED",
};

export function money(cents: number): string {
  return "$" + (cents / 100).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export function dollars(amount: number): string {
  return "$" + Number(amount).toLocaleString("en-US", { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

export const BID_WINDOW_OPTIONS = [
  { label: "1 DAY", days: 1 },
  { label: "3 DAYS", days: 3 },
  { label: "7 DAYS", days: 7 },
  { label: "14 DAYS", days: 14 },
  { label: "30 DAYS", days: 30 },
];

export function timeLeft(closeIso?: string | null): string {
  if (!closeIso) return "";
  const diff = new Date(closeIso).getTime() - Date.now();
  if (diff <= 0) return "BIDDING CLOSED";
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  if (days > 0) return `${days}D ${hours}H LEFT`;
  if (hours > 0) return `${hours}H ${mins}M LEFT`;
  return `${mins}M LEFT`;
}
