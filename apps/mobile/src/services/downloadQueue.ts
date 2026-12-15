import PQueue from "p-queue";
import {
  downloadTrack,
  type DownloadOptions,
  type Progress as DProgress,
  type DownloadPhase,
} from "deezer-downloader";
import { createDeezerGwClient } from "deezer-gw";
import {
  useDownloadStore,
  type DownloadQueueItem,
} from "@/stores/useDownloadStore";

const queue = new PQueue({ concurrency: 1 });
let isProcessing = false;

function formatSpeed(bytesPerSec: number): string {
  if (bytesPerSec < 1024) return `${bytesPerSec.toFixed(1)} B/s`;
  if (bytesPerSec < 1024 * 1024)
    return `${(bytesPerSec / 1024).toFixed(1)} KB/s`;
  return `${(bytesPerSec / (1024 * 1024)).toFixed(1)} MB/s`;
}

function calculateETA(remainingBytes: number, speed: number): number {
  if (speed <= 0 || remainingBytes <= 0) return 0;
  return Math.round(remainingBytes / speed);
}

async function getAlbumTrackIds(
  albumId: string,
  arl: string,
): Promise<string[]> {
  // Usar proxy en todas las peticiones (incluyendo gw-light)
  const client = createDeezerGwClient({
    arl,
    proxy: { wrapRequests: true },
    showLogs: true,
  });
  const result = await client.pageAlbum({ ALB_ID: albumId });
  return result.SONGS.data.map((track) => track.SNG_ID);
}

async function processQueueItem(item: DownloadQueueItem) {
  const {
    _updateProgress,
    _setAbortController,
    _startNextTrack,
    _completeItem,
    _errorItem,
    getArl,
  } = useDownloadStore.getState();

  const arl = await getArl();
  const controller = new AbortController();
  _setAbortController(item.id, controller);

  // Determine track IDs to download
  let trackIds: string[];
  if (item.type === "album" && item.trackIds && item.trackIds.length > 0) {
    trackIds = item.trackIds;
  } else if (item.type === "album") {
    // Fetch album track list via deezer-gw
    try {
      trackIds = await getAlbumTrackIds(item.deezerId, arl);
      // Update the store with the fetched track IDs for progress display
      _updateProgress(item.id, { trackIds, totalTracks: trackIds.length });
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      _errorItem(item.id, `Error obteniendo lista de canciones: ${message}`);
      return;
    }
  } else {
    // Single track
    trackIds = [item.deezerId];
  }

  const totalTracks = trackIds.length;
  const startTime = Date.now();
  // Acumular bytes totales del álbum para progreso real (opcional: estimar si no sabemos)
  let albumTotalBytes = 0;
  let albumDownloadedBytes = 0;

  for (let i = item.currentTrackIndex ?? 0; i < trackIds.length; i++) {
    const trackId = trackIds[i];

    // Check if cancelled
    if (controller.signal.aborted) {
      return;
    }

    // Update current track index for albums
    if (item.type === "album") {
      _updateProgress(item.id, { currentTrackIndex: i, status: "downloading" });
    }

    try {
      await downloadTrack(trackId, {
        arl,
        useProxy: true,
        signal: controller.signal,
        context: {
          type: item.type === "track" ? "song" : item.type,
          containerName: item.title,
        },
        onProgress: (progress: DProgress) => {
          const elapsed = (Date.now() - startTime) / 1000;

          // Handle different phases
          if (progress.phase === "downloading") {
            const speed =
              elapsed > 0 && progress.downloaded
                ? progress.downloaded / elapsed
                : 0;

            // For albums: overall progress = (completed tracks + current track progress%) / total
            let overallProgress = progress.percent ?? 0;
            let overallDownloaded = progress.downloaded ?? 0;
            let overallTotal = progress.total ?? 0;

            if (item.type === "album") {
              overallProgress =
                ((i + (progress.percent ?? 0) / 100) / totalTracks) * 100;
              overallDownloaded = i * 1000000 + (progress.downloaded ?? 0); // aprox
              overallTotal = totalTracks * 1000000; // aprox
            }

            _updateProgress(item.id, {
              phase: "downloading" as DownloadPhase,
              progress: overallProgress,
              decryptProgress: 0,
              downloaded: overallDownloaded,
              total: overallTotal,
              speed,
              eta: calculateETA(overallTotal - overallDownloaded, speed),
              status: "downloading",
            });
          } else if (progress.phase === "decrypting") {
            // Fase de descifrado: progress = progreso del álbum (pista actual),
            // decryptProgress = % independiente de descifrado de la pista actual.
            const decryptProgress = progress.progress ?? 0;
            const overallProgress =
              item.type === "album" ? ((i + 1) / totalTracks) * 100 : 100;

            _updateProgress(item.id, {
              phase: "decrypting" as DownloadPhase,
              progress: overallProgress,
              decryptProgress,
              status: "downloading",
            });
          } else if (progress.phase === "completed") {
            // Track completed - will be handled by loop
          }
        },
      });

      console.log(`✅ Descargado track ${trackId}`);
    } catch (error) {
      if (controller.signal.aborted) {
        return;
      }
      const message = error instanceof Error ? error.message : String(error);
      console.error(`❌ Error descargando track ${trackId}:`, message);
      _errorItem(item.id, message);
      return;
    }

    // Move to next track
    if (i < trackIds.length - 1) {
      _startNextTrack(item.id);
    }
  }

  _completeItem(item.id);
}

async function processQueue() {
  if (isProcessing) return;
  isProcessing = true;

  while (true) {
    const { queue: currentQueue } = useDownloadStore.getState();
    const pendingItem = currentQueue.find(
      (item) => item.status === "pending" || item.status === "paused",
    );

    if (!pendingItem) {
      isProcessing = false;
      return;
    }

    // Add to p-queue for sequential processing
    await queue.add(() => processQueueItem(pendingItem));
  }
}

// Subscribe to store changes to auto-process
useDownloadStore.subscribe((state) => {
  const hasPending = state.queue.some(
    (item) => item.status === "pending" || item.status === "paused",
  );
  // console.log("🔔 Store subscription fired, queue:", state.queue.map(i => ({ id: i.id, title: i.title, status: i.status })));
  if (hasPending && !isProcessing) {
    console.log("▶️ Starting processQueue");
    processQueue();
  }
});

export { queue, processQueue };
