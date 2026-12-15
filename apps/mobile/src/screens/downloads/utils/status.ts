import type { DownloadQueueItem } from "@/stores/useDownloadStore";

export function getStatusColor(status: DownloadQueueItem["status"]): string {
  switch (status) {
    case "downloading":
      return "#1d9bf0";
    case "completed":
      return "#22c55e";
    case "error":
      return "#ef4444";
    case "paused":
      return "#f59e0b";
    case "pending":
      return "#6b7280";
    default:
      return "#6b7280";
  }
}

export function getStatusLabel(status: DownloadQueueItem["status"]): string {
  switch (status) {
    case "downloading":
      return "Descargando";
    case "completed":
      return "Completado";
    case "error":
      return "Error";
    case "paused":
      return "Pausado";
    case "pending":
      return "Pendiente";
    case "cancelled":
      return "Cancelado";
    default:
      return "";
  }
}
