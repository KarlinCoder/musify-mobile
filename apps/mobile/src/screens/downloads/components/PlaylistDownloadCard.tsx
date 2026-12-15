import type { DownloadQueueItem } from "@/stores/useDownloadStore";
import DownloadCardBase from "./DownloadCardBase";

export default function PlaylistDownloadCard({
  item,
}: {
  item: DownloadQueueItem;
}) {
  return <DownloadCardBase item={item} showArtist={false} />;
}
