import type { DownloadQueueItem } from "@/stores/useDownloadStore";
import DownloadCardBase from "./DownloadCardBase";

export default function SongDownloadCard({
  item,
}: {
  item: DownloadQueueItem;
}) {
  return <DownloadCardBase item={item} />;
}
