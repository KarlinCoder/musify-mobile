import { create } from "zustand";
import { devtools } from "zustand/middleware";

export type DownloadStatus =
  | "pending"
  | "downloading"
  | "paused"
  | "completed"
  | "error"
  | "cancelled";

export type DownloadPhase = "downloading" | "decrypting" | "completed";

export interface DownloadQueueItem {
  /** ID único del item en la cola (no el ID de Deezer). */
  id: string;
  /** ID en Deezer de la canción o álbum a descargar. */
  deezerId: string;
  type: "track" | "album" | "playlist";
  title: string;
  artist: string;
  cover: string | null;
  status: DownloadStatus;
  /** Fase actual de la descarga: 'downloading' (0-100%), 'decrypting' (0-100%), 'completed' */
  phase?: DownloadPhase;
  /** Progreso de descarga 0-100% (escala independiente del descifrado). */
  progress: number;
  /** Progreso de descifrado 0-100% (escala independiente de la descarga). */
  decryptProgress: number;
  downloaded: number;
  total: number;
  speed: number;
  eta: number;
  error: string | null;
  abortController: AbortController | null;

  // For albums and playlists
  trackIds?: string[];
  currentTrackIndex?: number;
  totalTracks?: number;
}

interface DownloadStore {
  queue: DownloadQueueItem[];
  arl: string | null;

  // Actions
  addToQueue: (item: Omit<DownloadQueueItem, "id" | "status" | "progress" | "decryptProgress" | "downloaded" | "total" | "speed" | "eta" | "error" | "abortController" | "currentTrackIndex">) => void;
  removeFromQueue: (id: string) => void;
  cancelDownload: (id: string) => void;
  pauseDownload: (id: string) => void;
  resumeDownload: (id: string) => void;
  retryDownload: (id: string) => void;
  clearCompleted: () => void;
  clearAll: () => void;
  setArl: (arl: string) => void;
  getArl: () => Promise<string>;

  // Internal actions (called by queue processor)
  _updateProgress: (id: string, progress: Partial<DownloadQueueItem>) => void;
  _setAbortController: (id: string, controller: AbortController) => void;
  _startNextTrack: (id: string) => void;
  _completeItem: (id: string) => void;
  _errorItem: (id: string, error: string) => void;
}

const generateId = () => `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;

export const useDownloadStore = create<DownloadStore>()(
  devtools(
    (set, get) => ({
      queue: [],
      arl: null,

      addToQueue: (item) =>
        set((state) => {
          const newItem: DownloadQueueItem = {
            ...item,
            id: generateId(),
            status: "pending" as DownloadStatus,
            progress: 0,
            decryptProgress: 0,
            downloaded: 0,
            total: 0,
            speed: 0,
            eta: 0,
            error: null,
            abortController: null,
            currentTrackIndex: 0,
          };
          console.log("🎵 addToQueue:", newItem);
          return {
            queue: [...state.queue, newItem],
          };
        }),

      removeFromQueue: (id) =>
        set((state) => ({
          queue: state.queue.filter((item) => item.id !== id),
        })),

      cancelDownload: (id) =>
        set((state) => {
          const item = state.queue.find((i) => i.id === id);
          if (item?.abortController) {
            item.abortController.abort();
          }
          return {
            queue: state.queue.filter((i) => i.id !== id),
          };
        }),

      pauseDownload: (id) =>
        set((state) => ({
          queue: state.queue.map((item) =>
            item.id === id && item.status === "downloading"
              ? { ...item, status: "paused" }
              : item
          ),
        })),

      resumeDownload: (id) =>
        set((state) => ({
          queue: state.queue.map((item) =>
            item.id === id && item.status === "paused"
              ? { ...item, status: "pending" }
              : item
          ),
        })),

      retryDownload: (id) =>
        set((state) => ({
          queue: state.queue.map((item) =>
            item.id === id && (item.status === "error" || item.status === "cancelled")
              ? { ...item, status: "pending", error: null, progress: 0, decryptProgress: 0, downloaded: 0, total: 0, speed: 0, eta: 0, currentTrackIndex: 0 }
              : item
          ),
        })),

      clearCompleted: () =>
        set((state) => ({
          queue: state.queue.filter((item) => item.status !== "completed"),
        })),

      clearAll: () =>
        set((state) => {
          state.queue.forEach((item) => {
            if (item.abortController) {
              item.abortController.abort();
            }
          });
          return { queue: [] };
        }),

      setArl: (arl) => set({ arl }),

      getArl: async () => {
        const { arl } = get();
        if (arl) return arl;
        const envArl = process.env.EXPO_PUBLIC_DEEZER_ARL;
        if (envArl) return envArl;
        throw new Error("No ARL disponible. Configura EXPO_PUBLIC_DEEZER_ARL.");
      },

      // Internal actions
      _updateProgress: (id, progress) =>
        set((state) => ({
          queue: state.queue.map((item) =>
            item.id === id ? { ...item, ...progress } : item
          ),
        })),

      _setAbortController: (id, controller) =>
        set((state) => ({
          queue: state.queue.map((item) =>
            item.id === id ? { ...item, abortController: controller } : item
          ),
        })),

      _startNextTrack: (id) =>
        set((state) => ({
          queue: state.queue.map((item) =>
            item.id === id && item.type === "album" && item.trackIds
              ? { ...item, currentTrackIndex: (item.currentTrackIndex ?? 0) + 1, progress: 0, decryptProgress: 0, downloaded: 0, total: 0, speed: 0, eta: 0 }
              : item
          ),
        })),

      _completeItem: (id) =>
        set((state) => ({
          queue: state.queue.map((item) =>
            item.id === id ? { ...item, status: "completed", progress: 100, decryptProgress: 100, phase: "completed" as DownloadPhase } : item
          ),
        })),

      _errorItem: (id, error) =>
        set((state) => ({
          queue: state.queue.map((item) =>
            item.id === id ? { ...item, status: "error", error } : item
          ),
        })),
    }),
    { name: "download-store" }
  )
);