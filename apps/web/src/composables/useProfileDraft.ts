import { DEFAULT_AVATAR, PLAYER_COLOURS, normalizeAvatar, type PlayerAvatar, type PublicPlayer } from '@playroom/shared';
import { onMounted, reactive, watch } from 'vue';
import { pickUnusedIdentity } from '../lib/identity';
import { readLocalPlayerKey, readPlayerProfile, writePlayerProfile } from '../lib/storage';

export interface ProfileDraft {
  displayName: string;
  avatar: PlayerAvatar;
  colour: (typeof PLAYER_COLOURS)[number];
  householdProfileId: string | null;
  householdProfiles: Array<{ id: string; name: string; avatar?: string }>;
}

export function useProfileDraft(players: () => PublicPlayer[] | undefined, joined: () => boolean) {
  const draft = reactive<ProfileDraft>({
    displayName: '',
    avatar: DEFAULT_AVATAR,
    colour: PLAYER_COLOURS[0],
    householdProfileId: null,
    householdProfiles: [],
  });
  let usedSavedProfile = false;

  function apply(source: { displayName: string; avatar: string; colour: string; householdProfileId: string | null }) {
    draft.displayName = source.displayName;
    draft.avatar = normalizeAvatar(source.avatar);
    if ((PLAYER_COLOURS as readonly string[]).includes(source.colour)) {
      draft.colour = source.colour as ProfileDraft['colour'];
    }
    draft.householdProfileId = source.householdProfileId;
  }

  onMounted(async () => {
    const saved = readPlayerProfile();
    if (saved) {
      usedSavedProfile = true;
      apply(saved);
    }
    const response = await fetch('/api/household/public');
    draft.householdProfiles = ((await response.json()) as { profiles: ProfileDraft['householdProfiles'] }).profiles;
  });

  watch(
    players,
    (list) => {
      if (usedSavedProfile || joined() || !list) return;
      const identity = pickUnusedIdentity(list);
      draft.avatar = identity.avatar;
      draft.colour = identity.colour;
    },
    { immediate: true },
  );

  watch(
    () => draft.householdProfileId,
    (profileId) => {
      const profile = draft.householdProfiles.find((entry) => entry.id === profileId);
      if (profile?.avatar) draft.avatar = normalizeAvatar(profile.avatar);
    },
  );

  return {
    draft,
    apply,
    /** Saves the preference on this device and returns the join or update payload. */
    payload() {
      const profile = {
        displayName: draft.displayName,
        avatar: draft.avatar,
        colour: draft.colour,
        householdProfileId: draft.householdProfileId,
      };
      writePlayerProfile(profile);
      return { ...profile, localPlayerKey: readLocalPlayerKey() };
    },
  };
}
