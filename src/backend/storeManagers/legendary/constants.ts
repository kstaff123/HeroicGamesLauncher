import { isSnap } from 'backend/constants/environment'
import { appFolder, toolsPath } from 'backend/constants/paths'
import { join } from 'path'
import { env } from 'process'

/**
 * Legacy/single-profile Legendary config path.
 *
 * Multi-profile support uses resolver helpers in ./profiles to pick
 * the active profile-specific path. Keep this path for backward compatibility
 * and migration of existing users.
 */
export const legacyLegendaryConfigPath = isSnap
  ? join(env.XDG_CONFIG_HOME!, 'legendary')
  : join(appFolder, 'legendaryConfig', 'legendary')

// Backward-compatible alias for modules that still expect this symbol.
export const legendaryConfigPath = legacyLegendaryConfigPath

export const legendaryUserInfo = join(legendaryConfigPath, 'user.json')
export const legendaryInstalled = join(legendaryConfigPath, 'installed.json')
export const thirdPartyInstalled = join(
  legendaryConfigPath,
  'third-party-installed.json'
)
export const legendaryMetadata = join(legendaryConfigPath, 'metadata')
export const epicRedistPath = join(toolsPath, 'redist', 'legendary')
