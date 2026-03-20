import { mkdirSync } from 'graceful-fs'
import { configStore } from 'backend/constants/key_value_stores'
import { appFolder } from 'backend/constants/paths'
import { join } from 'path'
import { EpicProfile } from 'common/types/legendary'
import { legacyLegendaryConfigPath } from './constants'

const EPIC_PROFILES_KEY = 'epic.profiles'
const ACTIVE_PROFILE_KEY = 'epic.activeProfileId'

function profilePath(profileId: string) {
  return join(appFolder, 'legendaryConfig', 'profiles', profileId, 'legendary')
}

function defaultProfile(): EpicProfile {
  return {
    id: 'default',
    label: 'Default',
    configPath: legacyLegendaryConfigPath
  }
}

function ensureProfileDirs(profile: EpicProfile) {
  mkdirSync(profile.configPath, { recursive: true })
}

export function getProfilesMap(): Record<string, EpicProfile> {
  const stored = configStore.get_nodefault(EPIC_PROFILES_KEY)
  if (!stored || typeof stored !== 'object') {
    return {}
  }
  return stored
}

function saveProfilesMap(profiles: Record<string, EpicProfile>) {
  configStore.set(EPIC_PROFILES_KEY, profiles)
}

export function ensureEpicProfilesInitialized() {
  const profiles = getProfilesMap()
  if (Object.keys(profiles).length === 0) {
    const profile = defaultProfile()
    ensureProfileDirs(profile)
    saveProfilesMap({ [profile.id]: profile })
    configStore.set(ACTIVE_PROFILE_KEY, profile.id)
    return
  }

  const activeProfileId = configStore.get_nodefault(ACTIVE_PROFILE_KEY)
  if (
    !activeProfileId ||
    typeof activeProfileId !== 'string' ||
    !profiles[activeProfileId]
  ) {
    const fallback = Object.keys(profiles)[0]
    configStore.set(ACTIVE_PROFILE_KEY, fallback)
  }
}

export function getEpicProfiles(): EpicProfile[] {
  ensureEpicProfilesInitialized()
  return Object.values(getProfilesMap())
}

export function getActiveEpicProfileId(): string {
  ensureEpicProfilesInitialized()
  const active = configStore.get_nodefault(ACTIVE_PROFILE_KEY)
  if (active && typeof active === 'string') {
    return active
  }
  return 'default'
}

export function getActiveEpicProfile(): EpicProfile {
  ensureEpicProfilesInitialized()
  const active = getActiveEpicProfileId()
  const profiles = getProfilesMap()
  return profiles[active] ?? defaultProfile()
}

export function getActiveLegendaryConfigPath(): string {
  const profile = getActiveEpicProfile()
  ensureProfileDirs(profile)
  return profile.configPath
}

export function getLegendaryConfigPathForProfile(profileId: string): string {
  if (profileId === 'default') {
    return legacyLegendaryConfigPath
  }
  return profilePath(profileId)
}

export function setActiveEpicProfile(profileId: string): EpicProfile {
  ensureEpicProfilesInitialized()
  const profiles = getProfilesMap()
  const profile = profiles[profileId]
  if (!profile) {
    throw new Error(`Profile '${profileId}' does not exist`)
  }
  configStore.set(ACTIVE_PROFILE_KEY, profileId)
  return profile
}

export function createEpicProfile(label?: string): EpicProfile {
  ensureEpicProfilesInitialized()
  const profiles = getProfilesMap()
  const profileId = `profile-${Date.now()}`
  const profile: EpicProfile = {
    id: profileId,
    label: label?.trim() || `Profile ${Object.keys(profiles).length + 1}`,
    configPath: getLegendaryConfigPathForProfile(profileId)
  }

  ensureProfileDirs(profile)
  saveProfilesMap({ ...profiles, [profileId]: profile })
  configStore.set(ACTIVE_PROFILE_KEY, profile.id)
  return profile
}

export function deleteEpicProfile(profileId: string): EpicProfile {
  ensureEpicProfilesInitialized()
  const profiles = getProfilesMap()
  const ids = Object.keys(profiles)

  if (ids.length <= 1) {
    throw new Error('Cannot delete the only remaining Epic profile')
  }

  if (!profiles[profileId]) {
    throw new Error(`Profile '${profileId}' does not exist`)
  }

  const updatedProfiles = { ...profiles }
  delete updatedProfiles[profileId]
  saveProfilesMap(updatedProfiles)

  const activeProfileId = getActiveEpicProfileId()
  if (activeProfileId === profileId) {
    const nextActive = Object.keys(updatedProfiles)[0]
    configStore.set(ACTIVE_PROFILE_KEY, nextActive)
    return updatedProfiles[nextActive]
  }

  return updatedProfiles[activeProfileId]
}

export function updateActiveProfileDetails(details: {
  accountId?: string
  displayName?: string
}) {
  ensureEpicProfilesInitialized()
  const profiles = getProfilesMap()
  const activeProfileId = getActiveEpicProfileId()
  const profile = profiles[activeProfileId]
  if (!profile) {
    return
  }

  profiles[activeProfileId] = {
    ...profile,
    accountId: details.accountId || profile.accountId,
    displayName: details.displayName || profile.displayName
  }

  saveProfilesMap(profiles)
}
