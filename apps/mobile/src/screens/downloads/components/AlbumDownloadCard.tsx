import type { DownloadQueueItem } from "@/stores/useDownloadStore";
import DownloadCardBase from "./DownloadCardBase";

export default function AlbumDownloadCard({
  item,
}: {
  item: DownloadQueueItem;
}) {
  return <DownloadCardBase item={item} />;
}
