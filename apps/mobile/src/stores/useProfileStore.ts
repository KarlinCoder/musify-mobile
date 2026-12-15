import { create } from "zustand";
import { devtools } from "zustand/middleware";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { userProfiles, type UserProfile } from "@/db/schema";

/**
 * Perfil por defecto que se siembra en la primera ejecución de la app
 * (la tabla user_profiles viene vacía tras las migraciones).
 */
const DEFAULT_PROFILE = {
  firstName: "Giancarlo",
  lastName: "Dennis",
  age: null,
  profilePictureUri: null,
  contactEmail: "giancarlo.dennis@musify.app",
};

export interface ProfileUpdateInput {
  firstName: string;
  lastName: string;
  age: number | null;
  /** Opcional: solo se actualiza el campo si se pasa explícito. */
  profilePictureUri?: string | null;
}

interface ProfileStore {
  profile: UserProfile | null;
  isLoading: boolean;
  isSaving: boolean;
  error: string | null;

  /** Carga el perfil desde la BD (siembra el default si no existe). */
  loadProfile: () => Promise<void>;
  /** Guarda cambios en la BD y devuelve true si tuvo éxito. */
  saveProfile: (input: ProfileUpdateInput) => Promise<boolean>;
}

const getFirstProfile = () => db.select().from(userProfiles).limit(1).get();

export const useProfileStore = create<ProfileStore>()(
  devtools(
    (set, get) => ({
      profile: null,
      isLoading: false,
      isSaving: false,
      error: null,

      loadProfile: async () => {
        if (get().isLoading || get().profile) return;
        set({ isLoading: true, error: null });
        try {
          let profile = getFirstProfile();
          if (!profile) {
            db.insert(userProfiles).values(DEFAULT_PROFILE).run();
            profile = getFirstProfile();
          }
          set({ profile });
        } catch (error) {
          console.error("No se pudo cargar el perfil:", error);
          set({ error: "No se pudo cargar el perfil." });
        } finally {
          set({ isLoading: false });
        }
      },

      saveProfile: async (input) => {
        const { profile, isSaving } = get();
        if (!profile || isSaving) return false;
        set({ isSaving: true, error: null });
        try {
          db.update(userProfiles)
            .set({
              firstName: input.firstName,
              lastName: input.lastName,
              age: input.age,
              ...(input.profilePictureUri !== undefined
                ? { profilePictureUri: input.profilePictureUri }
                : {}),
              updatedAt: new Date(),
            })
            .where(eq(userProfiles.id, profile.id))
            .run();

          set((state) => ({
            profile: state.profile
              ? {
                  ...state.profile,
                  firstName: input.firstName,
                  lastName: input.lastName,
                  age: input.age,
                  ...(input.profilePictureUri !== undefined
                    ? { profilePictureUri: input.profilePictureUri }
                    : {}),
                }
              : state.profile,
          }));
          return true;
        } catch (error) {
          console.error("No se pudo guardar el perfil:", error);
          set({ error: "No se pudo guardar el perfil." });
          return false;
        } finally {
          set({ isSaving: false });
        }
      },
    }),
    { name: "profile-store" }
  )
);
